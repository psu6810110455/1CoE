# 1CoE: Tech Empire — Backend Architecture & Documentation (571 / AG-2)

เอกสารชุดนี้อธิบายโครงสร้างฐานข้อมูล ความสัมพันธ์ของข้อมูล การไหลของคำสั่ง/เหตุการณ์แบบ Real-time และสถานะของระบบฝั่ง Backend (`apps/api/`) สำหรับงาน **Tech Empire V1** เพื่อใช้ตรวจงานร่วมกันในทีมและใช้อ้างอิงตอนพรีเซนต์

## สารบัญเอกสาร

1. [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md) — **System Architecture ภาพรวมสำหรับนำเสนอ** (End-to-End ตั้งแต่ Multi-User Clients, Frontend, K8s Service/HPA, 3 API Pods, Redis Pub/Sub & Locks, PostgreSQL 16 ไปจนถึง CI/CD & Trivy Security + ตารางความสัมพันธ์และผลทดสอบรวม)
2. [ER_DIAGRAM.md](./ER_DIAGRAM.md) — Entity-Relationship Diagram ของฐานข้อมูล PostgreSQL ทั้งหมด 10 ตาราง (3 ตารางเดิม + 7 ตาราง Tech Empire V1) พร้อม Key, Constraint, Index และแผน Rollback
3. [SEQUENCE_DIAGRAM.md](./SEQUENCE_DIAGRAM.md) — Sequence Diagrams ครบ 7 สถานการณ์ (Lobby, BUILD/RESEARCH + Idempotency, Market FIFO + Turn Resolve, Reconnect + Restart, Per-Player Coalescing Buffer, Multi-Pod `UNNEST` + Redis Turn Lock, และ Redis Outage Presence Fail-Safe)
4. [STATE_DIAGRAM.md](./STATE_DIAGRAM.md) — State Diagrams ของ `Room`, `Player Connection` (รวม Multi-Pod Fail-Safe), `Game Turn`, `Building` และ `Employee` พร้อมเงื่อนไขเปลี่ยนสถานะและ Error Code
5. [DATA_STRUCTURE.md](./DATA_STRUCTURE.md) — สรุปโครงสร้างข้อมูล (Shared Contract V1 ↔ Domain ↔ PostgreSQL ↔ Redis Cluster), กฎความปลอดภัย/การแยกข้อมูลข้ามห้อง และกลไก Optimization

### เอกสารเชื่อมโยงฝั่ง Infrastructure & FinOps (496)
- [infrastructure/local496/architecture-finops.md](../../infrastructure/local496/architecture-finops.md) — Topology ทดสอบในเครื่อง, แผนภาพ Failover เมื่อ Pod A หยุดทำงาน และสูตรคำนวณ FinOps
- [infrastructure/local496/MULTIPOD.md](../../infrastructure/local496/MULTIPOD.md) — ผลทดสอบ Multi-Pod 3 Pods และเปรียบเทียบ PostgreSQL Batching Before/After
- [infrastructure/local496/SERVICE-HPA.md](../../infrastructure/local496/SERVICE-HPA.md) — หลักฐานทดสอบ Kubernetes Service + HPA Auto Scaling (`1 → 3 → 1`)

## การรันทดสอบฝั่ง Backend

```bash
# 1) Unit + HTTP + Socket.IO + Perf/Coalescing + Multi-Pod Cluster (Memory/In-process)
npx tsx --test apps/api/test/tech-empire.b001.test.ts \
  apps/api/test/tech-empire.b002.test.ts \
  apps/api/test/tech-empire.perf.test.ts \
  apps/api/test/tech-empire.multipod.test.ts

# 2) Live PostgreSQL 16 & Redis 7 Integration Tests (Docker Local — แยก schema/prefix ชั่วคราวอัตโนมัติ)
docker compose up -d postgres redis
TEST_DATABASE_URL=postgresql://postgres:changeme_local_only@127.0.0.1:5432/coe_game \
  TEST_REDIS_URL=redis://127.0.0.1:6379 \
  npx tsx --test apps/api/test/tech-empire.postgres.test.ts apps/api/test/tech-empire.redis.test.ts
```

> **ความปลอดภัย:** ชุดทดสอบ `tech-empire.postgres.test.ts` และ `tech-empire.redis.test.ts` อ่านเฉพาะตัวแปร `TEST_DATABASE_URL` และ `TEST_REDIS_URL` เท่านั้น ไม่ยุ่งกับ `DATABASE_URL` / `REDIS_URL` จริง และสร้าง schema/prefix ชั่วคราวแล้วลบคืนหลังจบเทสทุกครั้ง
