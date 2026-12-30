# 1CoE: Tech Empire — Backend Architecture & Documentation (571 / AG-2)

เอกสารชุดนี้อธิบายโครงสร้างฐานข้อมูล ความสัมพันธ์ของข้อมูล การไหลของคำสั่ง/เหตุการณ์แบบ Real-time และสถานะของระบบฝั่ง Backend (`apps/api/`) สำหรับงาน **Tech Empire V1** เพื่อใช้ตรวจงานร่วมกันในทีมและใช้อ้างอิงตอนพรีเซนต์

## สารบัญเอกสาร

1. [ER_DIAGRAM.md](./ER_DIAGRAM.md) — Entity-Relationship Diagram ของฐานข้อมูล PostgreSQL ทั้งหมด 10 ตาราง (3 ตารางเดิม + 7 ตาราง Tech Empire V1) พร้อม Key, Constraint, Index และแผน Rollback
2. [SEQUENCE_DIAGRAM.md](./SEQUENCE_DIAGRAM.md) — Sequence Diagram ครบวงจรตั้งแต่สร้างห้อง, เข้าห้อง, เล่นเกม (`BUILD` / `RESEARCH` / `PLACE_ORDER`), Idempotency, จบเทิร์น/จบเกม, Reconnect และ Server Restart Timer Recovery
3. [STATE_DIAGRAM.md](./STATE_DIAGRAM.md) — State Diagram ของ `Room`, `Player Connection`, `Game Turn`, `Building` และ `Employee` พร้อมเงื่อนไขเปลี่ยนสถานะและ Error Code
4. [DATA_STRUCTURE.md](./DATA_STRUCTURE.md) — สรุปโครงสร้างข้อมูล (TypeScript Domain ↔ Shared Contract V1 ↔ PostgreSQL), กฎความปลอดภัย/การแยกข้อมูลข้ามห้อง และคำตอบเชิงเทคนิคสำหรับประเด็นความสัมพันธ์ของระบบ

## การรันทดสอบฝั่ง Backend

```bash
# 1) Unit + HTTP + Multi-Client Socket.IO + Server Restart (Memory Repo)
npx tsx --test apps/api/test/tech-empire.b001.test.ts apps/api/test/tech-empire.b002.test.ts

# 2) Live PostgreSQL 16 Integration + Rollback Test (ใช้ Docker Local — แยก schema ชั่วคราวอัตโนมัติ)
docker compose up -d postgres
TEST_DATABASE_URL=postgresql://postgres:changeme_local_only@127.0.0.1:5432/coe_game \
  npx tsx --test apps/api/test/tech-empire.postgres.test.ts
```

> **ความปลอดภัย:** ชุดทดสอบ `tech-empire.postgres.test.ts` อ่านเฉพาะตัวแปร `TEST_DATABASE_URL` เท่านั้น ไม่ยุ่งกับ `DATABASE_URL` จริง และสร้าง schema ชั่วคราว (`te_it_*`) แล้วลบคืนหลังจบเทสทุกครั้ง
