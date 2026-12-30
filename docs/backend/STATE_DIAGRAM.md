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

## 2. Player Connection State Diagram

```mermaid
stateDiagram-v2
    [*] --> online : Create/Join Room & Socket.IO connect

    online --> online : Multi-tab extra socket connect / one tab closes (activeSockets > 0)
    online --> reconnecting : Last active socket disconnects (activeSockets == 0)

    reconnecting --> online : Socket reconnects before disconnectGraceMs (cancels offline timer)
    reconnecting --> offline : disconnectGraceMs expires (default 15s) with 0 sockets

    offline --> online : Socket reconnects with valid roomSessionToken + room:resume
```

- **Multi-Tab Safety:** `tech-empire.socket.ts` นับจำนวน socket ที่ยังเปิดอยู่ด้วย `Set<socketId>` ต่อคู่ `(roomId, playerId)` เพื่อไม่ให้การปิดแท็บสำรองเปลี่ยนสถานะผู้เล่นเป็น `reconnecting` ขณะอีกแท็บยังเชื่อมต่ออยู่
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
