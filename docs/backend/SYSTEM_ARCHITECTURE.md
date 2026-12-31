# 1CoE: Tech Empire — System Architecture Overview (Presentation Ready)

เอกสารภาพรวมสถาปัตยกรรมระบบทั้งหมดของ **1CoE: Tech Empire** สำหรับใช้อธิบายความสัมพันธ์ของทุกองค์ประกอบในการนำเสนอ โดยต่อยอดจากหลักฐานการทดสอบ Multi-Pod, HPA และ FinOps ของ 496 ใน [infrastructure/local496/architecture-finops.md](../../infrastructure/local496/architecture-finops.md), [MULTIPOD.md](../../infrastructure/local496/MULTIPOD.md) และ [SERVICE-HPA.md](../../infrastructure/local496/SERVICE-HPA.md) โดยไม่ทำซ้ำรายละเอียดการคำนวณต้นทุนหรือสคริปต์คลัสเตอร์

---

## 1. End-to-End System Architecture (ภาพรวมระบบทั้งหมด)

```mermaid
flowchart TB
    subgraph Users["Clients and Multi-User Roles"]
        Host["Host Browser · Create Room / Start / QR Control"]
        Guest["Guest and Mobile Browsers · Join via QR or Code (up to 40 players)"]
        Proj["Classroom Projector · HostProjectorModal (QR + Live Leaderboard)"]
        Member["Authenticated CoE Member · Optional Bearer authToken"]
    end

    subgraph Edge["Frontend Layer (apps/web · 455)"]
        WebApp["React + TypeScript + Vite · Living Campus V2 (2D Pixel Art)"]
        WebNet["roomClient.ts (REST) + socketClient.ts (Socket.IO)"]
        WebHost["Static / Edge Hosting · Vercel Preview / Final Cloud TBD"]
    end

    subgraph Contract["Shared Contract (packages/shared · 496)"]
        Shared["@1coe/shared (TechEmpireV1) · Zod Strict Schemas + Catalog"]
    end

    subgraph Traffic["Load Balancing and Auto Scaling (496)"]
        LB["Load Balancer / K8s Service (arena 8080) · REST + WebSocket"]
        Metrics["Kubernetes Metrics Server"]
        HPA["HorizontalPodAutoscaler (autoscaling/v2) · CPU 60% (1 to 3 Pods)"]
    end

    subgraph Cluster["Stateless Backend Cluster (apps/api · 571 · Docker Node 22 Non-Root)"]
        PodA["API Pod A · Express + Socket.IO + Engine"]
        PodB["API Pod B · Express + Socket.IO + Engine"]
        PodC["API Pod C · Express + Socket.IO + Engine"]
    end

    subgraph Data["Shared State, Messaging and Persistence"]
        Redis[("Redis 7 · Pub/Sub Adapter (te1:sio) + Control (te1:ctrl) + Turn Locks")]
        PG[("PostgreSQL 16 · ACID FOR UPDATE · 7 Tech Empire + 3 Legacy Tables")]
    end

    subgraph DevSecOps["CI/CD and Security Pipeline (.github/workflows)"]
        CI["GitHub Actions Tech Empire CI · 40/40 Tests (Real Postgres + Redis)"]
        Sec["Trivy Vulnerability Scan + Husky check-secrets.mjs"]
    end

    Host --> WebApp
    Guest --> WebApp
    Proj --> WebApp
    Member --> WebApp
    WebHost -.->|"serves SPA"| WebApp
    WebApp --> WebNet

    Shared -.->|"validates UI payloads"| WebApp
    Shared -.->|"validates REST / WS / Engine"| PodA

    WebNet -->|"HTTPS REST + WSS Socket.IO"| LB
    LB --> PodA
    LB --> PodB
    LB --> PodC

    Metrics --> HPA
    HPA -.->|"scales replicas 1 -> 3 -> 1"| PodA
    HPA -.->|"scales replicas 1 -> 3 -> 1"| PodB
    HPA -.->|"scales replicas 1 -> 3 -> 1"| PodC

    PodA <-->|"Pub/Sub + Control + Locks (6379)"| Redis
    PodB <-->|"Pub/Sub + Control + Locks (6379)"| Redis
    PodC <-->|"Pub/Sub + Control + Locks (6379)"| Redis

    PodA -->|"ACID SQL + UNNEST Batching (5432)"| PG
    PodB -->|"ACID SQL + UNNEST Batching (5432)"| PG
    PodC -->|"ACID SQL + UNNEST Batching (5432)"| PG

    CI -.->|"verifies PRs to redesign/tech-empire"| Cluster
    Sec -.->|"scans filesystem and commits"| Cluster
```

> **หมายเหตุสถานะการใช้งานจริง:** โครงสร้าง Multi-Pod (3 API Pods + Kubernetes Service + HPA + PostgreSQL 16 + Redis 7) และชุดทดสอบรวม 41/41 (40 Tests ใน GitHub Actions CI + 1 Kubernetes Failover Test ที่รันในเครื่อง) ได้รับการทดสอบจริงแล้วใน Docker Desktop Kubernetes และ GitHub Actions ([MULTIPOD.md](../../infrastructure/local496/MULTIPOD.md), [SERVICE-HPA.md](../../infrastructure/local496/SERVICE-HPA.md)) ส่วนการเลือก Cloud Provider ปลายทางสำหรับ Deploy Production อยู่ระหว่างรอผลการทดสอบเล่นร่วมกัน 3 คนและมติทีม

---

## 2. Inside an API Pod — Backend Layered Architecture (`apps/api/`)

แผนภาพนี้แสดงการทำงานภายในแต่ละ API Pod ที่ทำให้เซิร์ฟเวอร์รองรับผู้เล่นพร้อมกัน 40 คนในห้องเดียวได้โดยไม่เกิด Event Loop Blocking หรือ Race Condition ข้าม Pod:

```mermaid
flowchart LR
    subgraph Inbound["1. Entry and Security Middleware"]
        Health["GET /api/health and /api/health/live · Bypass Rate Limiter"]
        MW["Helmet + Strict CORS + apiLimiter"]
        Routes["tech-empire.routes.ts · POST /api/rooms, /join, GET /state"]
        Socket["tech-empire.socket.ts · Socket.IO /api/socket.io"]
    end

    subgraph Realtime["2. Real-time Delivery and Cluster Coordination"]
        Coalesce["Coalescing Buffer · pendingEventsByRoom O(players) + MATCH_FINISHED Priority"]
        Presence["Presence and Turn Timers · 3-State Fail-Safe + Bounded Retry (max 2)"]
        ClusterCoord["tech-empire.cluster.ts · Redis Adapter + te1:ctrl + Lua Turn Locks"]
    end

    subgraph Domain["3. Authoritative Service and Pure Engine"]
        Cache["Bounded Session Cache · max 4,096 SHA-256 Token Hashes"]
        Service["tech-empire.service.ts · Idempotency + Post-Commit notifyEvents"]
        Engine["tech-empire.engine.ts · deepFreeze Catalog/Map + Seeded PRNG"]
    end

    subgraph Storage["4. Optimized Persistence Layer"]
        Repo["tech-empire.repository.ts · FOR UPDATE + Lazy Load + Dirty UNNEST"]
    end

    PG[("PostgreSQL 16 · PG_POOL_MAX default 10")]
    Redis[("Redis 7 · Pub/Sub + Turn Locks")]

    MW --> Routes
    MW --> Socket
    Routes --> Service
    Socket --> Service
    Socket <--> Coalesce
    Socket <--> Presence
    Presence <--> ClusterCoord
    Coalesce --> ClusterCoord
    ClusterCoord <--> Redis

    Service <--> Cache
    Service --> Engine
    Service --> Repo
    Service -.->|"after COMMIT only"| Coalesce
    Repo --> PG
```

---

## 3. Component & Data Relationship Matrix ("ใช้อะไรบ้าง สัมพันธ์กันยังไง")

| Layer | Component / File | Technology | Protocol / Port | ความสัมพันธ์กับส่วนอื่น | สถานะการตรวจยืนยัน |
|---|---|---|---|---|---|
| **Frontend UI** | `apps/web/src/features/tech-empire/` | React 18, TypeScript, Vite, 2D Pixel Art | HTTPS / WSS | รับอินพุตจาก Host, Guest มือถือ (QR) และจอ Projector ส่ง REST ผ่าน `roomClient.ts` และ WebSocket ผ่าน `socketClient.ts` | ✅ Build + 2-Browser E2E + Responsive 390/1440px |
| **Shared Contract** | `packages/shared/` (`TechEmpireV1`) | Zod `.strict()` + TypeScript | Compile + Runtime | เป็น Single Source of Truth เชื่อม `apps/web` กับ `apps/api` ป้องกัน schema drift และ validate ทุกคำสั่ง | ✅ 8/8 Contract & Fixture Tests |
| **Load Balancer & Auto Scaling** | `infrastructure/local496/api.yaml`, `SERVICE-HPA.md` | Kubernetes Service (`ClusterIP`) + HPA `autoscaling/v2` + Metrics Server | TCP / HTTP `:8080` | กระจายทราฟฟิกเข้า API Pods และปรับจำนวน Pod อัตโนมัติ `1 → 3 → 1` ตาม CPU Utilization เป้าหมาย 60% | ✅ ผ่านบน Docker Desktop K8s (7,280 actions, 0% error) |
| **Backend API & Gateway** | `apps/api/src/modules/tech-empire/*` | Node.js 22, Express, Socket.IO 4, Helmet | HTTP + WS `:8080` / `:4000` | คุมเกมแบบ Server-Authoritative, ตรวจสิทธิ์/Idempotency, ส่ง event หลัง Commit ผ่าน Coalescing Buffer และแยก `/api/health` ออกจาก Rate Limiter | ✅ 29/29 API Tests + C-003 Realtime + Socket Proxy |
| **Cluster Messaging & Locks** | `tech-empire.cluster.ts` | `@socket.io/redis-adapter`, `redis` (`^6.4.0` / `redis:7-alpine`) | Redis TCP `:6379` | กระจาย `game:event` ข้าม Pod (`te1:sio`), ซิงก์สถานะออนไลน์/Timer (`te1:ctrl`) และล็อกการจบเทิร์นด้วย `SET NX PX` + Lua (`te1:turnlock:*`) โดย fallback เป็น Single-Pod ได้เมื่อไม่ตั้ง `REDIS_URL` | ✅ ผ่าน Multi-Pod Tests + Real Redis CI + K8s 3 Pods |
| **Persistent Database** | `apps/api/sql/migrations/001_tech_empire_v1.sql` | PostgreSQL 16 (`pg` Pool + `UNNEST`) | PostgreSQL TCP `:5432` | เก็บความจริงถาวร 7 ตาราง Tech Empire + 3 ตารางเดิม (Hybrid Relational + JSONB), ล็อกระดับห้องด้วย `FOR UPDATE` และกู้ Turn Timer หลัง Restart | ✅ Real Postgres 16 CI + K8s 3 Pods + Rollback Tested |
| **CI/CD & Security** | `.github/workflows/tech-empire-ci.yml`, `trivy-scan.yml`, `scripts/check-secrets.mjs` | GitHub Actions, Trivy, Husky, ESLint | Git Push / PR | รัน Build, Typecheck, Lint, Real Postgres + Redis Tests และสแกนช่องโหว่/ความลับอัตโนมัติก่อน Merge | ✅ 40/40 CI Tests PASS (+ 1 Local K8s Failover Test = 41/41) + Trivy PASS บน `14f7d58` |
| **Cloud Production Hosting** | `vercel.json`, `render.yaml`, `HYBRID_CLOUD_DEPLOY.md`, `DEPLOY_CHECKLIST.md` | Hybrid Cloud (Vercel + Cloud Provider ตามมติทีม) | HTTPS / WSS | เชื่อม Frontend Edge กับ Backend + Managed Postgres/Redis + Monitoring/Alert/IAM/FinOps | ⏳ รอผลทดสอบเล่น 3 คนและประชุมทีมเลือกผู้ให้บริการ |

---

## 4. Multi-User Roles & Interaction Flows (ผู้ใช้หลายบทบาทและการปฏิสัมพันธ์)

| บทบาทผู้ใช้ | ช่องทางเข้าใช้งาน | สิทธิ์และการปฏิสัมพันธ์ในระบบ | การป้องกันฝั่ง Backend |
|---|---|---|---|
| **Host (ผู้สร้างห้อง / ผู้สอน)** | Desktop Browser → `POST /api/rooms` | สร้างห้อง, เปิด QR / Room Code, กด `START_GAME`, เล่นสร้างเมืองแข่งไปพร้อมห้องเรียน | ตรวจ `isHost` บนเซิร์ฟเวอร์ (Non-host ส่ง `START_GAME` ได้ `NOT_HOST`) |
| **Guest / Player (ผู้เล่น / นิสิต)** | Mobile / Desktop → สแกน QR หรือกรอก Code → `POST /api/rooms/:code/join` | เข้าเล่นได้ทันทีโดยไม่ต้องสมัครสมาชิก (`user_id = NULL`), กด `SET_READY`, `BUILD`, `RESEARCH`, `PLACE_ORDER` ซื้อขายกับเพื่อน, `END_TURN`, และ Reconnect กลับห้องเดิม | ออก `roomSessionToken` (`te1_*`) เก็บเฉพาะ SHA-256 hash; แยกเมืองส่วนตัวผ่านช่อง `player:roomId:playerId` ห้ามเห็นเมืองคนอื่น |
| **Projector / Classroom View** | หน้าจอโปรเจกเตอร์ (`HostProjectorModal`) | แสดง QR Code ขนาดใหญ่สำหรับสแกนเข้าห้อง, สถานะ Ready ของทุกคน และ Leaderboard / รางวัลสดบนหน้าห้อง | ใช้ state สาธารณะ (`room`, `players` summary, `leaderboard`, `market`) โดยไม่รั่วข้อมูลเมืองส่วนตัวของใคร |
| **Authenticated CoE Member** | ส่ง Optional `Authorization: Bearer <authToken>` | ผูกผลการเล่นเข้ากับบัญชี `users` เดิม และใช้งาน Cloud Save / Memorials ร่วมกับระบบเดิมได้ | แยก `authToken` (HMAC-SHA256) ออกจาก `roomSessionToken` เด็ดขาด ห้ามใช้ข้ามประเภท |
| **Autonomous Turn Timer (Server)** | `tech-empire.socket.ts` + `tech-empire.cluster.ts` | บังคับจบเทิร์นอัตโนมัติเมื่อครบ `turn_ends_at` แม้มีผู้เล่นหลุด หรือ Pod เดิมดับกลางเกม | ใช้ Redis `SET NX PX` + `expectedTurnId` ใน DB `FOR UPDATE` ป้องกันการ resolve เทิร์นซ้ำข้าม Pod |

---

## 5. หลักฐานผลทดสอบประสิทธิภาพและความเสถียร (Joint Evidence: 571 + 496)

| รอบการปรับปรุง / การทดสอบ | ปัญหาที่พบก่อนแก้ | แนวทางแก้ไขหลัก | ผลวัดก่อน → หลัง (Verified) | แหล่งอ้างอิง |
|---|---|---|---|---|
| **PR #11 (B-004): Event Loop & Health** | `/api/health` ติด Rate Limiter และ `structuredClone` + `Zod.parse` ซ้ำทำให้ CPU เต็มที่ 40 คน | แยก `/api/health` + `/api/health/live`, Fast structural clone, `deepFreeze` catalog/map | Single-Pod 40 คน P95: **`306.22 → 16.15 ms` (`-94.7%`)**, Error `0%` | `apps/api/test/tech-empire.perf.test.ts` |
| **PR #14 (B-005): Emit Coalescing** | คิว `emitChainByRoom` สะสม 3,241–5,955 ชุด ทำให้ `MATCH_FINISHED` ส่งช้า 6–9 วินาที | เปลี่ยนเป็น Per-Player Latest-State Coalescing Buffer (`O(players)`) พร้อมให้สิทธิ์ `MATCH_FINISHED` สูงสุด | Local 40p×90t tail wait: **`1,483 → 10 ms` (`-99.3%`)**, คิว `5,955 → 30` | `apps/api/src/modules/tech-empire/tech-empire.socket.ts` |
| **PR #16 + #18: Redis Multi-Pod & Failover** | Pod เดียวรับ failover ไม่ได้ และหาก Redis ขัดข้อง `fetchSockets()` อาจทำผู้เล่นออนไลน์กลายเป็น offline | เชื่อม `@socket.io/redis-adapter`, Control Channel, Lua Turn Lock, และ 3-state Presence Check (`unknown` + retry 2 ครั้ง) | ลบ Pod A กลางเกม → Host Reconnect Pod C → เล่นจบตรงกัน 100%, ผ่านทั้ง Redis Outage Tests | [architecture-finops.md](../../infrastructure/local496/architecture-finops.md), [MULTIPOD.md](../../infrastructure/local496/MULTIPOD.md) |
| **PR #17 (B-007): PostgreSQL Batching** | N+1 SQL loops ใต้ `FOR UPDATE` (~90–129 queries/action) ทำให้ 40 คนบน Postgres จริง P95 พุ่ง `5.69–10.60 s` | Dirty-set `UNNEST` single-query batching, Lazy `loadCities`, Checkpoint snapshots, Bounded `sessionCache` | SQL/action ลด **`89–94%`** (`~129 → 8–12` statements); K8s 3 Pods 40 คน P95: **`5,690.52 → 1,413.76–2,245.99 ms` (`-60.5% ถึง -75.2%`)**, `560/560` Error `0%`, Web Timeout `0` | [MULTIPOD.md](../../infrastructure/local496/MULTIPOD.md), `tech-empire.postgres.test.ts` |
| **K8s Service + HPA (496)** | พิสูจน์การขยาย/ลดจำนวน Pod อัตโนมัติพร้อม PostgreSQL + Redis จริง | Kubernetes Service + HPA `1 → 3 → 1` (CPU target 60%) | `7,280/7,280` actions สำเร็จ (`0%` error, `0` timeouts ≥8s), Scale 1→3→1 สำเร็จ | [SERVICE-HPA.md](../../infrastructure/local496/SERVICE-HPA.md) |

---

## 6. แผนภาพและเอกสารที่เกี่ยวข้องใน Repository

- **ฝั่งโครงสร้างพื้นฐาน, Failover และ FinOps (496):**
  - [infrastructure/local496/architecture-finops.md](../../infrastructure/local496/architecture-finops.md) — Topology ทดสอบในเครื่อง, Failover Sequence เมื่อลบ Pod A และสูตรคำนวณ FinOps
  - [infrastructure/local496/MULTIPOD.md](../../infrastructure/local496/MULTIPOD.md) — ผลทดสอบ 3 Pods + PostgreSQL Batching Before/After
  - [infrastructure/local496/SERVICE-HPA.md](../../infrastructure/local496/SERVICE-HPA.md) — หลักฐาน Auto Scaling 1→3→1 ผ่าน Kubernetes Service
- **ฝั่งออกแบบ Backend, Data Structure และ State/Sequence (571):**
  - [ER_DIAGRAM.md](./ER_DIAGRAM.md) — ER Diagram 10 ตาราง (7 ตาราง Tech Empire V1 + 3 ตารางเดิม)
  - [DATA_STRUCTURE.md](./DATA_STRUCTURE.md) — โครงสร้างข้อมูล, Hybrid Relational+JSONB, Redis Control/Lock และกฎ Invariants
  - [SEQUENCE_DIAGRAM.md](./SEQUENCE_DIAGRAM.md) — Sequence Diagrams ครบ 7 สถานการณ์ (REST, Socket.IO, Market, Reconnect, Coalescing Buffer, Multi-Pod UNNEST + Turn Lock, Redis Outage Fail-Safe)
  - [STATE_DIAGRAM.md](./STATE_DIAGRAM.md) — State Diagrams ของ Room, Player Connection (รวม Multi-Pod Fail-Safe), Game Turn และ Entities
