# Database ER Diagram (PostgreSQL — Tech Empire V1)

ฐานข้อมูลใช้ PostgreSQL (Docker Local `postgres:16-alpine` และ Neon Serverless Postgres) โดยคงตารางเดิมของระบบบัญชี/เกมเดิมไว้ครบ (`users`, `game_saves`, `memorials`) และเพิ่มตาราง Tech Empire V1 แบบ Additive จำนวน **7 ตาราง** (`apps/api/sql/migrations/001_tech_empire_v1.sql`)

## Entity-Relationship Diagram

```mermaid
erDiagram
    users {
        uuid id PK
        varchar student_id UK "10-digit student ID"
        varchar display_name
        varchar cohort
        text password_hash "scrypt salt:hash"
        timestamptz last_active_at
        timestamptz created_at
    }

    game_saves {
        uuid id PK
        uuid user_id FK
        varchar slot_name UK "UNIQUE(user_id, slot_name)"
        varchar seed
        varchar province
        int age
        int turn
        double net_worth
        boolean is_ended
        jsonb state_json
        timestamptz updated_at
    }

    memorials {
        uuid id PK
        uuid user_id FK "NULL allowed"
        varchar name
        int age
        varchar province
        double net_worth
        varchar seed
        varchar ending_title
        varchar playstyle
        timestamptz created_at
    }

    rooms {
        text room_id PK
        varchar room_code UK "6-char A-Z0-9"
        varchar mode "singleplayer|classroom|quick_match"
        varchar status "waiting|playing|finished"
        text host_player_id
        smallint max_players "1..40"
        int turn_duration_sec
        smallint max_turns
        text current_turn_id
        smallint current_turn_number
        varchar turn_phase "planning|resolving|event|finished"
        timestamptz turn_ends_at "NULL in singleplayer/finished"
        text seed "deterministic RNG seed"
        jsonb market_json "prices, openOrders, npcQuotes, leaderboard"
        jsonb active_events_json
        jsonb awards_json
        timestamptz created_at
        timestamptz updated_at
    }

    room_players {
        text player_id PK
        text room_id FK
        uuid user_id FK "NULL for Guest"
        text session_token_hash UK "SHA-256 of roomSessionToken"
        timestamptz session_expires_at
        varchar display_name
        varchar company_name
        varchar specialization "hardware|software|cloud|resources"
        boolean is_host
        boolean is_ready
        smallint ended_turn_number
        varchar connection_status "online|reconnecting|offline"
        int last_sequence "per-(room_id, player_id)"
        smallint ap_remaining
        smallint ap_max
        jsonb score_json
        timestamptz joined_at
        timestamptz last_seen_at
    }

    cities {
        text company_id PK
        text room_id FK
        text owner_player_id FK "UNIQUE(room_id, owner_player_id)"
        varchar company_name
        varchar stage "startup..superpower"
        jsonb resources_json
        jsonb map_json
        jsonb buildings_json
        jsonb employees_json
        jsonb research_json
        double net_income_last_turn
        jsonb history_json
        timestamptz updated_at
    }

    room_actions {
        uuid id PK
        text room_id FK
        text player_id FK
        uuid action_id UK "UNIQUE(room_id, player_id, action_id)"
        text turn_id
        varchar action_type
        text payload_hash "SHA-256 canonical payload"
        jsonb payload_json
        int result_sequence
        timestamptz created_at
    }

    room_snapshots {
        uuid id PK
        text room_id FK
        text player_id FK
        smallint turn_number
        int sequence UK "UNIQUE(room_id, player_id, sequence)"
        jsonb state_json
        timestamptz created_at
    }

    market_orders {
        text order_id PK "roomId_ord_seq"
        text room_id FK
        text player_id FK
        varchar resource "rawMaterials|components|data"
        varchar side "buy|sell"
        int unit_price
        int quantity_total
        int quantity_remaining
        varchar status "open|filled|cancelled"
        timestamptz created_at
    }

    market_trades {
        uuid trade_id PK
        text room_id FK
        text buy_order_id FK "NULL if taker buy"
        text sell_order_id FK "NULL if taker sell"
        text buyer_player_id FK
        text seller_player_id FK
        varchar resource
        int quantity
        int unit_price
        int total_amount
        timestamptz created_at
    }

    users ||--o{ game_saves : "owns cloud saves"
    users ||--o{ memorials : "submits legacy records"
    users ||--o{ room_players : "joins rooms as authenticated user"

    rooms ||--|{ room_players : "contains members"
    rooms ||--o{ cities : "scopes private cities"
    rooms ||--o{ room_actions : "audits idempotent actions"
    rooms ||--o{ room_snapshots : "stores per-player snapshots"
    rooms ||--o{ market_orders : "hosts room order book"
    rooms ||--o{ market_trades : "records atomic trades"

    room_players ||--o| cities : "owns 1 private city per room"
    room_players ||--o{ room_actions : "submits commands"
    room_players ||--o{ room_snapshots : "resumes latest state"
    room_players ||--o{ market_orders : "places orders"
    room_players ||--o{ market_trades : "buys or sells"

    market_orders ||--o{ market_trades : "matched as maker order"
```

## สรุป Constraints & Indexes สำคัญ

| ตาราง | Constraint / Index | หน้าที่หลัก |
|---|---|---|
| `rooms` | `room_code UNIQUE`, `idx_rooms_status_created` | ค้นหาห้องด้วยรหัส 6 ตัว, ค้นหาห้องที่ `playing` เพื่อกู้คืน Turn Timer หลัง Server Restart |
| `room_players` | `session_token_hash UNIQUE`, `user_id NULL` | ยืนยันตัวตนด้วย `roomSessionToken` แบบ hash (ไม่เก็บ token จริง) และรองรับทั้ง Guest กับ `/api/auth` |
| `cities` | `UNIQUE (room_id, owner_player_id)` | บังคับ 1 ผู้เล่น = 1 เมืองส่วนตัวต่อห้อง ป้องกันเมืองปนกันข้ามผู้เล่นหรือข้ามห้อง |
| `room_actions` | `UNIQUE (room_id, player_id, action_id)` | ป้องกันการหักเงิน/AP ซ้ำเมื่อ client retry (`payload_hash` เดิมคืน Ack เดิม, ต่างคืน `DUPLICATE_ACTION`) |
| `room_snapshots` | `UNIQUE (room_id, player_id, sequence)`, `idx_room_snapshots_latest` | เก็บ snapshot แยกตาม `(room_id, player_id)` เพื่อให้ `GET /state` และ `room:resume` ดึงสถานะล่าสุดได้ทันที |
| `market_orders` | `order_id PK` (`${roomId}_ord_${seq}`), `idx_market_orders_match` | ป้องกัน PK ชนข้ามห้อง และเร่งความเร็วการจับคู่ FIFO ราคาตรงกันภายในห้องเดียวกัน |
| `market_trades` | `idx_market_trades_room`, `CHECK (quantity >= 1)` | บันทึกประวัติการซื้อขายแบบ Atomic ใน SQL Transaction เดียวกับการตัดบัญชีทั้งสองฝ่าย |

## Migration & Rollback
- **ติดตั้งตาราง:** `apps/api/sql/migrations/001_tech_empire_v1.sql` (และ auto-init ใน `apps/api/src/config/database.ts`)
- **ย้อนกลับ (Rollback):** `apps/api/sql/migrations/001_tech_empire_v1.down.sql` ลบเฉพาะ 7 ตารางของ Tech Empire ตามลำดับ Foreign Key โดย **ไม่กระทบ `users`, `game_saves`, `memorials`**
