# Backend Sequence Diagrams (REST + Socket.IO + Reconnect + Restart)

แผนภาพลำดับการทำงานจริงของ `apps/api/` (`tech-empire.routes.ts`, `tech-empire.socket.ts`, `tech-empire.service.ts`, `tech-empire.engine.ts`, `tech-empire.repository.ts`) ตามสัญญา `TechEmpireV1`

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
