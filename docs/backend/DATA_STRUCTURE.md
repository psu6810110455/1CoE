# Backend Data Structures & Domain Relationships (571 / AG-2)

เอกสารนี้สรุปโครงสร้างข้อมูลทั้งหมดที่ฝั่ง Backend (`apps/api/`) ใช้งาน ความสัมพันธ์ระหว่าง **Shared Contract V1 (`@1coe/shared`) ↔ Domain Model (`tech-empire.types.ts`) ↔ PostgreSQL Schema** และกฎความปลอดภัย/การคำนวณที่สำคัญ

---

## 1. โครงสร้างข้อมูลหลัก (Domain vs Contract vs Database)

| Layer | Type / Table | ขอบเขต (Scope) | หน้าที่หลัก |
|---|---|---|---|
| **Shared Contract** (`@1coe/shared`) | `TechEmpireV1.Lobby` / `Snapshot` / `Event` / `Action` / `Ack` / `Failure` | Client ↔ Server | Single Source of Truth สำหรับ validate input/output ด้วย Zod `.strict()` ทั้ง REST และ Socket.IO |
| **Shared Catalog** (`@1coe/shared`) | `TechEmpireV1.buildingCatalog` | Static กลาง | กำหนด `cost.money`, `footprint {w, h}`, `outputPerTurn`, `upkeepPerTurn` ของทั้ง 6 อาคาร (เซิร์ฟเวอร์อ่านจากที่นี่โดยตรง ไม่เชื่อราคาจาก client) |
| **Backend Aggregate** (`tech-empire.types.ts`) | `RoomAggregate` | ต่อ 1 ห้อง (`roomId`) | ศูนย์รวม state ของห้องในหน่วยความจำระหว่างประมวลผล transaction: `room`, `seed`, `turn*`, `players[]`, `citiesByPlayerId`, `market`, `activeEvents`, `leaderboard`, `awards`, sequence counters |
| **Player State** (`room_players`) | `RoomPlayerRecord` | ต่อ `(room_id, player_id)` | เก็บสิทธิ์ Host, Ready, `connectionStatus`, `lastSequence`, `apRemaining`, `user_id` (nullable สำหรับ Guest) และ `sessionTokenHash` |
| **Private City** (`cities`) | `PlayerCityRecord` | `1:1` ต่อ `(room_id, owner_player_id)` | เก็บ `company`, `resources`, `map`, `buildings[]`, `employees[]`, `research`, `history[]` แยกเป็นรายบุคคลอย่างเด็ดขาด |
| **Idempotency Log** (`room_actions`) | `StoredActionRecord` | `UNIQUE(room_id, player_id, action_id)` | เก็บ `payloadHash` (SHA-256 ของ canonical JSON) และ `resultSequence` เพื่อกันหักเงิน/AP ซ้ำเมื่อ retry |
| **Market Book & Trades** (`market_orders`, `market_trades`) | `MarketState`, `MarketTradeRecord` | ต่อ 1 ห้อง (`roomId`) | Order book กลางของห้อง (จับคู่ FIFO ราคาตรงกัน ห้ามจับคู่ตัวเอง) + ประวัติ trade ที่เกิดใน SQL Transaction เดียว |
| **Timer Recovery** (`rooms`) | `ActiveTimedRoom` | ห้องที่ `playing` + `planning` | `{ roomId, currentTurnId, turnEndsAt }` ใช้กู้ Turn Timer กลับมาหลัง Server Restart |

---

## 2. แนวคิดการออกแบบ Hybrid Relational + JSONB (PostgreSQL / Neon)

Backend แยกคอลัมน์ออกเป็น 2 กลุ่มเพื่อสมดุลระหว่าง **Data Integrity (ACID)** กับ **ความเร็วบน Neon Serverless Postgres**:

1. **Relational Columns + Constraints (ต้อง Query, Lock, Enforce Uniqueness):**
   - `rooms.room_code UNIQUE`, `rooms.status`, `rooms.turn_phase`, `rooms.turn_ends_at` → ใช้ `SELECT ... FOR UPDATE` ล็อกระดับห้องตอนทำ transaction และ query กู้คืน timer หลัง restart
   - `room_players.session_token_hash UNIQUE`, `room_players.user_id FK -> users(id)` → ยืนยันตัวตนเร็วและผูกบัญชีเดิมโดยไม่พังโหมด Guest
   - `cities` ตั้ง `UNIQUE (room_id, owner_player_id)` → ป้องกันผู้เล่นมีเมืองซ้อน
   - `room_actions` ตั้ง `UNIQUE (room_id, player_id, action_id)` → บังคับ Idempotency ระดับฐานข้อมูล
   - `market_orders` ตั้ง `order_id PK` (`${roomId}_ord_${seq}`) และ `market_trades` → ป้องกันชน PK ข้ามห้องและเก็บ audit trail การซื้อขาย
2. **JSONB Columns (อ่าน/เขียนพร้อมกันทั้งก้อนใน Transaction เดียว):**
   - `cities`: `resources_json`, `map_json`, `buildings_json`, `employees_json`, `research_json`, `history_json`
   - เหตุผล: 1 เทิร์นของผู้เล่นต้องตรวจและอัปเดตทั้งเงิน, พลังงาน, อาคาร, พนักงาน และวิจัยพร้อมกัน การเก็บเป็น row เดียวต่อผู้เล่นทำให้ 1 action ใช้เพียง `BEGIN → SELECT FOR UPDATE → UPSERT → COMMIT` ลด round-trip และ connection pool load บน Neon Free Tier (max 10 connections)

---

## 3. กฎความถูกต้องและความปลอดภัยของข้อมูล (Invariants)

### 3.1 การแยก Token 2 ประเภท (Auth Isolation)
- **`authToken` (`/api/auth`):** HMAC-SHA256 stateless token (อายุ 7 วัน) ใช้ระบุตัวตนบัญชีนักศึกษา CoE บน `/api/auth`, `/api/saves` และส่งแบบ **Optional** ตอน `POST /api/rooms` หรือ `POST /api/rooms/:roomCode/join` เพื่อผูก `user_id` (หากส่งมาแต่ไม่ถูกต้องจะปฏิเสธ `UNAUTHORIZED`, หากไม่ส่งจะเข้าเป็น Guest `user_id = NULL`)
- **`roomSessionToken` (`te1_<random32bytes>`):** Opaque session token เฉพาะห้อง (อายุ 12 ชม.) เก็บเฉพาะ **SHA-256 hash** ใน `room_players.session_token_hash` ใช้เฉพาะ `GET /api/rooms/:roomId/state` และ Socket.IO `auth: { roomSessionToken }`
- **ห้ามใช้ข้ามกัน:** นำ `authToken` ไปอ่าน state หรือต่อ Socket จะถูกปฏิเสธ `UNAUTHORIZED` และนำ `roomSessionToken` ไปสร้าง/เข้าห้องในฐานะบัญชีจะถูกปฏิเสธ `UNAUTHORIZED` เช่นกัน

### 3.2 การแยกข้อมูลข้ามห้องและข้ามผู้เล่น (Isolation)
- **Private City Projection (`buildStateForPlayer`):** ทุกครั้งที่ส่ง `STATE_UPDATED` หรือ `room:state` เซิร์ฟเวอร์สร้าง payload แยกต่อผู้รับแต่ละคน โดยใส่เฉพาะ `citiesByPlayerId[self.playerId]` เท่านั้น และส่งผ่านช่องส่วนตัว `player:${roomId}:${playerId}` ไม่เคย broadcast เมืองของคนอื่น
- **Global Unique IDs ข้ามห้อง:**
  - `roomId`: `r_<12-char-uuid>`
  - `playerId`: `p_<12-char-uuid>`
  - `buildingId`: `${ownerPlayerId}_b${seq}`
  - `orderId`: `${roomId}_ord_${seq}` (แก้ปัญหา PK ชนข้ามห้องใน `market_orders`)
  - `eventId`: `${roomId}_evt_${seq}`
- **Per-`(room_id, player_id)` Sequence:** เพิ่ม `lastSequence` เฉพาะผู้เล่นที่ได้รับ event นั้น เช่น `BUILD` ของ P1 เพิ่มเฉพาะ `lastSequence` ของ P1 ทำให้เลข sequence ของ P2 ต่อเนื่องไม่เกิดช่องว่างหลอก

### 3.3 ความถูกต้องทางเศรษฐกิจ (Economic & Concurrency Invariants)
- **Idempotency (`room_actions`):** คำนวณ `payloadHash = sha256(canonicalJson({ turnId, type, payload }))` (เรียง key ก่อน hash)
  - `actionId` ซ้ำ + `payloadHash` เดิม → คืน `Ack { success: true, actionId, sequence: resultSequence }` เดิมทันที ไม่หักเงิน/AP ซ้ำ
  - `actionId` ซ้ำ + `payloadHash` ต่าง → คืน `DUPLICATE_ACTION`
- **Multi-Tile Validation ก่อนหักเงิน:** ตรวจขอบเขตแผนที่, terrain (`road`/`coast`/`hazard`) และ overlap ทุกช่องของ `footprint {w, h}` ให้ผ่านทั้งหมดก่อนหัก `cost.money`
- **Non-Cumulative Capacity:** `energyCapacity` คำนวณสดจาก `BASE_ENERGY_CAPACITY (10) + sum(active power_plant)` + โบนัสวิจัย ไม่บวกทบสะสมทุกเทิร์น
- **Escrow Market Matching (`PLACE_ORDER`):** หักเงิน (ฝั่ง `buy`) หรือหักสินค้า (ฝั่ง `sell`) เข้า escrow ทันทีตอนวางคำสั่ง แล้วจับคู่ FIFO กับคำสั่งฝั่งตรงข้ามราคาตรงกันในห้องเดียวกันโดยบังคับ `existing.playerId !== actorPlayerId` ป้องกันยอดติดลบ, self-matching และ double-spend
- **Deterministic Simulation & Scoring:** ใช้ PRNG (`createSeededRng`) จาก `room.seed` + `turnNumber` ทำให้ผลตลาด/อันดับจาก seed และลำดับคำสั่งเดิมออกมาเหมือนกันทุกครั้ง โดยคำนวณคะแนนรวม `0..100` จากน้ำหนัก GDD: `Technology 35%`, `Economy 25%`, `Industry 15%`, `Innovation 15%`, `Resilience 10%`

### 3.4 Post-Commit Event Emission & Restart Recovery
- `TechEmpireService` ยิง `notifyEvents(...)` ไปยัง Socket.IO **หลังจาก `withRoomTransaction` commit สำเร็จแล้วเท่านั้น** ป้องกัน client ได้รับ event ของ transaction ที่ถูก rollback หรืออ่าน state เก่าก่อน commit
- `forceResolveTurn(roomId, expectedTurnId)` ตรวจ `currentTurnId === expectedTurnId` ภายใน transaction lock เพื่อไม่ให้ Turn Timer กับ `END_TURN` resolve เทิร์นเดียวกันซ้ำ
- เมื่อเซิร์ฟเวอร์รีสตาร์ท `index.ts` และ `tech-empire.socket.ts` จะเรียก `recoverTurnTimers()` ดึง `rooms` ที่ยัง `playing` จากฐานข้อมูลมากู้ timer ตาม `turn_ends_at` ทันที (และตรวจซ้ำอีกครั้งตอนผู้เล่น reconnect หรือส่ง `room:resume`)

---

## 4. โครงสร้างข้อมูลสำหรับ Multi-Pod Redis และ PostgreSQL Batching (PR #14, #16, #17)

| โครงสร้าง / กลไก | ที่อยู่ไฟล์ | รูปแบบข้อมูล / Key | บทบาทสำคัญ |
|---|---|---|---|
| **Redis Control Channel** | `tech-empire.cluster.ts` | `te1:ctrl` (`presence:online`, `turn:sync`, `turn:clear`) | ซิงก์สถานะการกลับมาออนไลน์และอายุ Turn Timer ข้ามทุก API Pod โดยไม่สร้างสถานะซ้อน |
| **Redis Distributed Turn Lock** | `tech-empire.cluster.ts` | `te1:turnlock:<roomId>:<turnId>` (`SET NX PX` + Lua release) | ให้มี Pod เดียวที่ยิง `forceResolveTurn` เมื่อครบเวลาเทิร์น และลบ lock เฉพาะเมื่อค่าตรงกับ `podId` ของเจ้าของ |
| **Per-Player Coalescing Buffer** | `tech-empire.socket.ts` | `pendingEventsByRoom: Map<roomId, Map<playerId, Event>>` + `deliveredSeqByRoom` | จำกัดขนาดคิวที่ `O(players)` ยุบ `STATE_UPDATED` ระหว่างทาง, รักษาลำดับ `sequence` เพิ่มขึ้นเสมอ และกัน `MATCH_FINISHED` ไม่ให้หายหรือค้าง |
| **Bounded Session Cache** | `tech-empire.service.ts` | `sessionCache` (สูงสุด `4,096` entries, key = SHA-256 hash) | ลด SQL lookup ของ `roomSessionToken` ซ้ำในทุก action โดยยังตรวจวันหมดอายุ `sessionExpiresAt` ทุกครั้ง |
| **Lazy City Load & Dirty-Set `UNNEST`** | `tech-empire.repository.ts` | `loadCities: 'none' \| { onlyPlayerId } \| 'all'` + `ensureAllCitiesLoaded()` | โหลดเฉพาะเมืองที่จำเป็นในแต่ละ action, อัปเดตเฉพาะแถวที่เปลี่ยนด้วย `UNNEST` 1 query (ข้าม static `map_json` ที่ไม่เปลี่ยน), ใช้ `jsonb_set` กับ `rooms` และเขียน `room_snapshots` เฉพาะจุด checkpoint (สร้างห้อง/เริ่มเกม/จบเทิร์น/จบเกม) |
| **Pool Sizing** | `apps/api/src/config/database.ts` | `PG_POOL_MAX` (`2..50`, default `10`) | ปรับจำนวน connection pool ให้เหมาะกับจำนวน Pod และโควต้าฐานข้อมูลโดยไม่ต้องแก้โค้ด |

ดูภาพรวมการเชื่อมโยงทุกองค์ประกอบใน [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md) และรายละเอียด Failover/FinOps ของทีม Infra ใน [infrastructure/local496/architecture-finops.md](../../infrastructure/local496/architecture-finops.md)
