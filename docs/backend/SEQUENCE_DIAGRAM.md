# Backend Sequence Diagrams (REST + Socket.IO + Multi-Pod Redis + PostgreSQL Batching)

แผนภาพลำดับการทำงานจริงของ `apps/api/` (`tech-empire.routes.ts`, `tech-empire.socket.ts`, `tech-empire.cluster.ts`, `tech-empire.service.ts`, `tech-empire.engine.ts`, `tech-empire.repository.ts`) ตามสัญญา `TechEmpireV1`

> **หมายเหตุ:** สำหรับแผนภาพลำดับการ **Failover เมื่อ Pod A ถูกปิดระหว่างเล่นแล้ว Host ย้ายไปเชื่อม Pod C** ดูเพิ่มเติมที่ [infrastructure/local496/architecture-finops.md](../../infrastructure/local496/architecture-finops.md) (เอกสารนี้โฟกัสกลไกภายในฝั่ง Backend เพื่อให้ครบชุดโดยไม่ซ้ำกัน)

---

## 1. สร้างห้อง, เข้าห้อง และเชื่อม Socket.IO (Lobby Flow)

```mermaid
sequenceDiagram
    autonumber
    actor Host as Host Browser (P1)
    actor Guest as Guest Browser (P2)
    participant REST as Express API (/api/rooms)
    participant Svc as TechEmpireService
    participant DB as PostgreSQL / Repo
    participant IO as Socket.IO (/api/socket.io)

    Host->>REST: POST /api/rooms (CreateRoom + Optional Bearer authToken)
    REST->>Svc: createRoom(body, authHeader)
    Svc->>Svc: verifyAuthToken (if header present) + generate roomSessionToken (te1_*)
    Svc->>DB: INSERT rooms, room_players (SHA-256 hash), room_snapshots (seq=1)
    DB-->>Svc: COMMIT
    Svc-->>REST: Session { roomSessionToken: P1, state: Lobby(seq=1) }
    REST-->>Host: 201 ApiSuccessResponse

    Host->>IO: connect(path="/api/socket.io", auth={ roomSessionToken: P1 })
    IO->>Svc: verifyRoomSessionToken(P1)
    Svc->>DB: SELECT room_players WHERE session_token_hash = sha256(P1)
    DB-->>Svc: { roomId, playerId: P1, sessionExpiresAt }
    IO->>IO: join("room:R1") & join("player:R1:P1")

    Guest->>REST: POST /api/rooms/:roomCode/join (JoinRoom, Guest or Auth)
    REST->>Svc: joinRoom(roomCode, body, authHeader)
    Svc->>DB: BEGIN + SELECT rooms FOR UPDATE + check waiting & capacity
    Svc->>DB: INSERT room_players (P2) + bump lastSequence (P1->2, P2->1) + COMMIT
    DB-->>Svc: COMMIT
    Svc-->>IO: notifyEvents(R1, LOBBY_UPDATED per player)
    IO-->>Host: emit game:event (LOBBY_UPDATED, seq=2, players=[P1,P2])
    Svc-->>REST: Session { roomSessionToken: P2, state: Lobby(seq=1) }
    REST-->>Guest: 200 ApiSuccessResponse

    Guest->>IO: connect(auth={ roomSessionToken: P2 })
    IO->>IO: join("room:R1") & join("player:R1:P2")
```

---

## 2. เริ่มเกม, ส่งคำสั่ง `BUILD` / `RESEARCH` และ Idempotency (กันหักเงินซ้ำ)

```mermaid
sequenceDiagram
    autonumber
    actor P1 as Host (P1)
    actor P2 as Guest (P2)
    participant IO as Socket.IO Gateway
    participant Svc as TechEmpireService
    participant Eng as Simulation Engine
    participant DB as PostgreSQL (Transaction)

    P2->>IO: emit game:action (START_GAME, turnId="lobby")
    IO->>Svc: executeAction(P2_token, action)
    Svc->>Eng: applyAction -> check isHost
    Eng-->>Svc: TechEmpireError(NOT_HOST)
    Svc-->>IO: Ack { success: false, error: NOT_HOST }
    IO-->>P2: ack(NOT_HOST)

    P1->>IO: emit game:action (START_GAME, actionId=U1, turnId="lobby")
    IO->>Svc: executeAction(P1_token, action)
    Svc->>DB: BEGIN + SELECT rooms FOR UPDATE
    Svc->>Eng: init Turn 1 (t1, endsAt) + private City for P1 & P2 + leaderboard
    Svc->>DB: UPSERT rooms, room_players, cities, room_actions(U1), room_snapshots + COMMIT
    Svc-->>IO: notifyEvents -> scheduleTurnTimer(R1, "t1", endsAt)
    IO-->>P1: emit game:event (STATE_UPDATED, city=P1_city only)
    IO-->>P2: emit game:event (STATE_UPDATED, city=P2_city only)
    IO-->>P1: ack { success: true, actionId: U1, sequence }

    Note over P1,DB: Private BUILD + Network Retry (Idempotency)
    P1->>IO: emit game:action (BUILD mine at 1,0, actionId=U2)
    IO->>Svc: executeAction(P1_token, action)
    Svc->>DB: BEGIN + check room_actions(R1, P1, U2) -> not found
    Svc->>Eng: validate footprint/cost/AP + deduct money + auto-assign idle NPCs
    Svc->>DB: save city(P1) + INSERT room_actions(U2, payloadHash, seq=S) + COMMIT
    IO-->>P1: emit game:event (STATE_UPDATED, seq=S) [P2 not notified]
    IO-->>P1: ack { success: true, actionId: U2, sequence: S }

    P1->>IO: retry game:action (same actionId=U2, same payload)
    IO->>Svc: executeAction -> found room_actions(U2) & same payloadHash
    Svc-->>IO: Ack { success: true, actionId: U2, sequence: S } (NO re-deduction)
    IO-->>P1: ack { success: true, actionId: U2, sequence: S }

    P1->>IO: bad retry (same actionId=U2, DIFFERENT payload)
    IO->>Svc: executeAction -> found room_actions(U2) & payloadHash mismatch
    Svc-->>IO: Ack { success: false, error: DUPLICATE_ACTION }
    IO-->>P1: ack(DUPLICATE_ACTION)
```

---

## 3. ตลาดกลาง `PLACE_ORDER` (Atomic FIFO) และจบเทิร์น / จบเกม

```mermaid
sequenceDiagram
    autonumber
    actor P1 as Seller (P1)
    actor P2 as Buyer (P2)
    participant IO as Socket.IO Gateway
    participant Svc as TechEmpireService
    participant DB as PostgreSQL (Transaction)

    P1->>IO: game:action (PLACE_ORDER sell 4 rawMaterials @ 5)
    IO->>Svc: BEGIN -> escrow 4 rawMaterials from P1 -> insert order R1_ord_1 -> COMMIT
    IO-->>P1: game:event (STATE_UPDATED, openOrders=[R1_ord_1])
    IO-->>P2: game:event (STATE_UPDATED, openOrders=[R1_ord_1])

    P2->>IO: game:action (PLACE_ORDER buy 4 rawMaterials @ 5)
    IO->>Svc: BEGIN -> escrow 20 money from P2 -> FIFO match R1_ord_1 (P2 != P1)
    Svc->>DB: credit +20 money to P1, +4 rawMaterials to P2, INSERT market_trades -> COMMIT
    IO-->>P1: game:event (STATE_UPDATED, identical market, P1 private city)
    IO-->>P2: game:event (STATE_UPDATED, identical market, P2 private city)

    Note over P1,DB: Turn Resolution (all END_TURN or Turn Deadline Timer)
    P1->>IO: game:action (END_TURN, t2)
    P2->>IO: game:action (END_TURN, t2)
    Svc->>DB: resolveTurnTick (production, upkeep, research unlock, scores, awards) -> COMMIT
    IO-->>P1: game:event (MATCH_FINISHED, leaderboard, awards)
    IO-->>P2: game:event (MATCH_FINISHED, leaderboard, awards)
```

---

## 4. Disconnect, Reconnect (`room:resume`) และ Server Restart Timer Recovery

```mermaid
sequenceDiagram
    autonumber
    actor P1 as Host (P1)
    actor P2 as Guest (P2)
    participant IO as Socket.IO Gateway
    participant Svc as TechEmpireService
    participant DB as PostgreSQL / Repo

    P2--xIO: disconnect (network drop)
    IO->>Svc: setPlayerConnectionStatus(R1, P2, "reconnecting")
    IO-->>P1: game:event (STATE_UPDATED, P2=reconnecting)
    Note over IO: After disconnectGraceMs (15s) with 0 sockets
    IO->>Svc: setPlayerConnectionStatus(R1, P2, "offline")
    IO-->>P1: game:event (STATE_UPDATED, P2=offline)

    P2->>IO: reconnect(auth={ roomSessionToken: P2 })
    IO->>Svc: verifyRoomSessionToken(P2) + setPlayerConnectionStatus("online")
    IO->>Svc: ensureRoomTurnTimer(R1)
    IO-->>P1: game:event (STATE_UPDATED, P2=online)

    P2->>IO: emit room:resume { schemaVersion: 1, roomId: R1, lastSequence }
    IO->>Svc: resumeRoom(P2_token, payload)
    Svc->>DB: load latest state for P2 only
    IO-->>P2: emit room:state (latest Snapshot with caught-up lastSequence)

    Note over IO,DB: Server Crash / Restart Recovery
    IO->>Svc: on startup -> recoverTurnTimers()
    Svc->>DB: SELECT room_id, current_turn_id, turn_ends_at FROM rooms WHERE status='playing' AND turn_phase='planning' AND turn_ends_at IS NOT NULL
    DB-->>Svc: active timed rooms
    IO->>IO: scheduleTurnTimer(roomId, currentTurnId, turnEndsAt)
    Note over IO: When turnEndsAt expires (or immediately if overdue)
    IO->>Svc: forceResolveTurn(roomId, expectedTurnId)
    Svc->>DB: BEGIN -> verify currentTurnId === expectedTurnId -> resolveTurnTick -> COMMIT
    IO-->>P1: game:event (STATE_UPDATED Turn N+1 or MATCH_FINISHED)
    IO-->>P2: game:event (STATE_UPDATED Turn N+1 or MATCH_FINISHED)
```

---

## 5. Per-Player Coalescing Buffer และ `MATCH_FINISHED` Delivery (PR #14 — แก้คิวค้าง 40 คน)

เมื่อผู้เล่น 40 คนส่งคำสั่งพร้อมกันในห้องเดียว (เช่น 90 เทิร์นรวม 3,640 คำสั่ง) แทนที่จะต่อคิวส่งทุก `STATE_UPDATED` แบบ FIFO จนเกิด backlog สะสมหลายพันชุด `tech-empire.socket.ts` ใช้ **Per-Player Latest-State Coalescing Buffer** (`pendingEventsByRoom`, ขนาด `O(players)`) ที่ยุบรวมสถานะระหว่างทางและรับประกันว่า `MATCH_FINISHED` ไม่สูญหายและเลข `sequence` เดินหน้าเสมอ:

```mermaid
sequenceDiagram
    autonumber
    actor P1 as Player 1..40
    participant Svc as TechEmpireService
    participant Buf as Coalescing Buffer (pendingEventsByRoom)
    participant Seq as deliveredSeqByRoom
    participant IO as Socket.IO Player Channel

    P1->>Svc: Burst of 40 concurrent END_TURN actions
    loop Intermediate commits before final player
        Svc->>Buf: enqueueEvent(R1, P, STATE_UPDATED seq=S1)
        Svc->>Buf: enqueueEvent(R1, P, STATE_UPDATED seq=S2 > S1)
        Note over Buf: Coalesce in O(1): overwrite S1 with latest S2
    end

    Svc->>Buf: enqueueEvent(R1, P, MATCH_FINISHED seq=S3)
    Note over Buf: MATCH_FINISHED has highest priority (never overwritten)

    Buf->>Seq: check S3 > deliveredSeq[R1][P]
    Seq-->>Buf: monotonic OK -> update deliveredSeq = S3
    Buf->>IO: emit game:event (MATCH_FINISHED, seq=S3)
    IO-->>P1: receives final leaderboard & awards (no 6-9s backlog)

    opt Late room:resume arrives while MATCH_FINISHED is pending
        P1->>IO: emit room:resume { roomId: R1, lastSequence }
        IO->>Buf: inspect pending[P]
        Note over Buf: Do NOT drop pending MATCH_FINISHED; only suppress stale STATE_UPDATED
        IO-->>P1: emit room:state (latest finished Snapshot)
    end
```

---

## 6. Multi-Pod PostgreSQL `UNNEST` Batching, Redis Pub/Sub และ Distributed Turn Lock (PR #16 & PR #17)

แสดงลำดับภายในเมื่อผู้เล่นกระจายอยู่คนละ API Pod โดยใช้ PostgreSQL 16 เป็นแหล่งข้อมูลหลัก (Source of Truth) และ Redis 7 ประสานงานข้าม Pod:

```mermaid
sequenceDiagram
    autonumber
    actor P1 as Player 1 (on Pod A)
    participant PodA as API Pod A (Service + Repo + Cluster)
    participant PG as PostgreSQL 16 (FOR UPDATE + UNNEST)
    participant Redis as Redis 7 Cluster (Adapter, Control, Locks)
    participant PodB as API Pod B (Cluster + Socket)
    actor P2 as Player 2 (on Pod B)

    P1->>PodA: game:action (END_TURN #40 / Final Player)
    PodA->>PodA: verifyRoomSessionToken -> sessionCache HIT (0 SQL)
    PodA->>PG: BEGIN + SELECT rooms FOR UPDATE + SELECT room_players
    Note over PodA,PG: Lazy City Load: loadCities = onlyPlayerId (for 1..39), call ensureAllCitiesLoaded() only when resolving turn
    PodA->>PG: SELECT cities WHERE room_id = R1 (single bulk query)
    PodA->>PodA: Engine resolveTurnTick (pure deterministic calculation)
    PodA->>PG: Dirty-Set UNNEST Bulk UPSERT (room_players, cities without static map_json)
    PodA->>PG: INSERT room_actions + Checkpoint room_snapshots (turn resolve / finish only) + COMMIT
    PG-->>PodA: COMMIT OK (~12 SQL total for 40 players)

    PodA->>Redis: Socket.IO Adapter publish (te1:sio -> player:R1:P1, player:R1:P2)
    PodA->>Redis: PUBLISH te1:ctrl { type: "turn:sync" | "turn:clear", podId: A }
    Redis-->>PodB: deliver game:event (player:R1:P2) + control message
    PodB-->>P2: emit game:event (STATE_UPDATED Turn N+1 or MATCH_FINISHED)
    PodB->>PodB: sync or clear local turn timer from te1:ctrl
    PodA-->>P1: emit game:event + ack { success: true }

    Note over PodA,PodB: When Turn Deadline Expires Simultaneously on Multiple Pods
    PodA->>Redis: SET te1:turnlock:R1:t2 podA NX PX ttlMs
    PodB->>Redis: SET te1:turnlock:R1:t2 podB NX PX ttlMs
    Redis-->>PodA: OK (lock owner)
    Redis-->>PodB: nil (skip duplicate timer fire)
    PodA->>PG: forceResolveTurn(R1, expectedTurnId="t2") inside FOR UPDATE
    PG-->>PodA: COMMIT Turn t3
    PodA->>Redis: EVAL RELEASE_LOCK_LUA (delete only if owner == podA)
```

---

## 7. Cross-Pod Presence Fail-Safe (`active` / `inactive` / `unknown`) และ Bounded Retry (PR #16 `008d73c`)

ป้องกันกรณีที่ Redis หรือ `io.in(channel).fetchSockets()` ขัดข้องชั่วคราวไม่ให้เปลี่ยนผู้เล่นที่ยังออนไลน์อยู่บนอีก Pod กลายเป็น `offline` โดยผิดพลาด:

```mermaid
sequenceDiagram
    autonumber
    actor P2 as Player 2
    participant PodA as API Pod A (Old Socket)
    participant Redis as Redis 7 Cluster (Adapter and Control)
    participant PodB as API Pod B (New Socket)
    participant PG as PostgreSQL 16

    P2--xPodA: socket disconnects from Pod A
    PodA->>PodA: capture disconnectEpoch = presenceEpochByMember[R1:P2]

    alt Case A: P2 reconnects to Pod B before grace timer fires
        P2->>PodB: reconnect(auth={ roomSessionToken: P2 })
        PodB->>Redis: PUBLISH te1:ctrl { type: "presence:online", roomId: R1, playerId: P2 }
        Redis-->>PodA: receive presence:online
        PodA->>PodA: bump presenceEpochByMember + cancel pending offline timer
    else Case B: Grace timer fires (15s) on Pod A
        PodA->>Redis: checkPlayerPresenceClusterWide -> io.in("player:R1:P2").fetchSockets()
        alt Redis returns sockets.length > 0 ("active")
            Redis-->>PodA: active socket found on another Pod
            PodA->>PodA: abort offline transition (player still online)
        else Redis confirms sockets.length === 0 ("inactive")
            Redis-->>PodA: confirmed 0 sockets cluster-wide
            PodA->>PG: setPlayerConnectionStatus(R1, P2, "offline")
        else Redis unavailable or fetchSockets() throws ("unknown")
            Redis--xPodA: timeout / connection error -> status = "unknown"
            Note over PodA: NEVER persist "offline" on unknown lookup!
            loop retryAttempt < MAX_PRESENCE_RETRY_ATTEMPTS (2)
                PodA->>PodA: reschedule presence check with bounded retry
                PodA->>Redis: re-check checkPlayerPresenceClusterWide
            end
            Note over PodA: If still "unknown" after 2 retries, fail-safe and keep current status (log warning)
        end
    end
```
