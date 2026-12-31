# Backend State Diagrams (Room, Player Connection, Game Turn & Entities)

เอกสารนี้สรุป State Machine ทั้งหมดที่เซิร์ฟเวอร์ (`apps/api/src/modules/tech-empire/`) ควบคุมแบบ Authoritative ตรงตาม `TechEmpireV1`

---

## 1. Room Lifecycle State Diagram

```mermaid
stateDiagram-v2
    [*] --> waiting : POST /api/rooms (CreateRoom)

    waiting --> waiting : POST /api/rooms/:code/join (players < maxPlayers)
    waiting --> waiting : game:action SET_READY (turnId="lobby")
    waiting --> playing : game:action START_GAME (Host only; singleplayer=1 or multiplayer>=2)

    playing --> playing : BUILD / RESEARCH / PLACE_ORDER / END_TURN (turnNumber < maxTurns)
    playing --> playing : Turn Timer expires → forceResolveTurn (turnNumber < maxTurns)
    playing --> finished : Final Turn resolves (turnNumber == maxTurns)

    finished --> [*] : Read-only GET /state & room:resume
```

| จากสถานะ | คำสั่งที่ถูกปฏิเสธ | Error Code |
|---|---|---|
| `playing` หรือ `finished` | ผู้เล่นใหม่เรียก `POST /api/rooms/:roomCode/join` | `ROOM_ALREADY_STARTED` |
| `waiting` (เต็ม `maxPlayers`) | ผู้เล่นใหม่เรียก `POST /api/rooms/:roomCode/join` | `ROOM_FULL` |
| `waiting` | Non-host ส่ง `START_GAME` | `NOT_HOST` |
| `waiting` | ส่ง `BUILD` / `RESEARCH` / `PLACE_ORDER` / `END_TURN` | `TURN_EXPIRED` |
| `finished` | ส่ง Action เปลี่ยนแปลงสถานะใดๆ | `TURN_EXPIRED` |

---

## 2. Player Connection State Diagram (Single-Pod & Multi-Pod Fail-Safe)

```mermaid
stateDiagram-v2
    [*] --> online : Create/Join Room & Socket.IO connect

    online --> online : Multi-tab extra socket / cross-Pod socket active (presence == "active")
    online --> reconnecting : Last local socket disconnects & cluster check confirms "inactive"

    reconnecting --> online : Socket reconnects on same or another Pod (presence:online cancels timer)
    reconnecting --> reconnecting : Grace timer fires but Redis check returns "unknown" (retry <= 2, fail-safe)
    reconnecting --> offline : Grace timer expires (default 15s) & cluster check confirms "inactive"

    offline --> online : Socket reconnects with valid roomSessionToken + room:resume
```

- **Multi-Tab & Multi-Pod Safety:** `tech-empire.socket.ts` นับจำนวน socket ในเครื่องด้วย `Set<socketId>` และตรวจข้าม Pod ด้วย `checkPlayerPresenceClusterWide()` (`io.in(playerChannel).fetchSockets()`) พร้อมรับข้อความ `presence:online` ผ่านช่อง `te1:ctrl` และตรวจ `presenceEpochByMember` เพื่อยกเลิก timer เก่าทันทีเมื่อผู้เล่นย้ายไปเชื่อมอีก Pod
- **Redis Outage Fail-Safe (PR #16 `008d73c`):** แยกผลลัพธ์เป็น 3 สถานะ (`'active' | 'inactive' | 'unknown'`) หาก Redis ขัดข้องหรือ `fetchSockets()` ล้มเหลวจะคืน `'unknown'` และทำ bounded retry สูงสุด `MAX_PRESENCE_RETRY_ATTEMPTS = 2` โดย **ไม่เปลี่ยนผู้เล่นเป็น `offline` โดยไม่มีหลักฐานยืนยัน**
- **Session Recovery:** ผู้เล่นที่อยู่สถานะ `reconnecting` หรือ `offline` ยังคงเป็นสมาชิกห้องเดิม (ไม่ถูกเตะออก) และกลับเข้าเกมด้วย `roomSessionToken` เดิม + ส่ง `room:resume` เพื่อรับ `room:state` ล่าสุด

---

## 3. Game Turn Lifecycle State Diagram

```mermaid
stateDiagram-v2
    [*] --> lobby : Room created (status="waiting", turnId="lobby")

    lobby --> planning : Host START_GAME → Turn 1 (turnId="t1", AP=3)

    state planning {
        [*] --> AcceptingActions
        AcceptingActions --> AcceptingActions : BUILD / RESEARCH / PLACE_ORDER (AP >= 1)
        AcceptingActions --> PlayerEndedTurn : Player sends END_TURN (AP → 0)
    }

    planning --> resolving : All players END_TURN OR turnEndsAt timer fires (expectedTurnId match)

    state resolving {
        [*] --> UpdateCapacities
        UpdateCapacities --> ApplyProductionAndUpkeep : non-cumulative energyCapacity
        ApplyProductionAndUpkeep --> ProgressResearch : unlock completed tech
        ProgressResearch --> ComputeLeaderboard : deterministic score & rankDelta
    }

    resolving --> planning : turnNumber < maxTurns (turnNumber++, reset AP=3, re-arm timer)
    resolving --> finished : turnNumber == maxTurns (room.status="finished", build awards)

    finished --> [*]
```

---

## 4. Employee & Building Lifecycle States (M2 → M3 Ready)

```mermaid
stateDiagram-v2
    direction LR
    [*] --> resting : Starter idle employee (no assignedBuildingId)
    resting --> commuting : Auto-assigned when BUILD succeeds
    commuting --> working : Turn resolves (resolveTurnTick)
    working --> evacuating : M3 Disaster impacts assigned building
    evacuating --> working : Disaster clears / building repaired
```

- **NPC Bandwidth Optimization:** เซิร์ฟเวอร์ส่งเฉพาะ `assignedBuildingId`, `targetBuildingId` และ `state` (`resting | commuting | working | evacuating`) ไม่มี `tilePos` ทุก tick เพื่อให้ฝั่ง Web คำนวณการเดินและแอนิเมชันเอง
- **Building Status:** M2 สร้างเสร็จเป็น `active` ทันที (พร้อมรองรับ `construction`, `paused`, `damaged`, `repair` ใน Contract V1 สำหรับรอบ M3)
