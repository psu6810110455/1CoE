# 1CoE • Tech Empire

เริ่มที่ [สถานะทีม](docs/TEAM_SYNC.md) → [บทบาทและงานแรก](docs/TASKS.md) → [GDD v2](docs/GDD.md) หมวด 10, 13–22 แล้วอ่านส่วนที่เกี่ยวกับงานตัวเอง

**รอบนี้ให้สำรวจและเสนอข้อมูลก่อน** ยังไม่มีสัญญาข้อมูล V1 ที่ทีมรับรอง ห้ามเริ่มลบเกมเดิม รีเซ็ตฐานข้อมูล หรือเปลี่ยนระบบจริงจากคำสั่งตัวอย่างใน GDD

| ผู้ดูแล | พื้นที่รับผิดชอบ | ผู้ร่วมตรวจ |
| --- | --- | --- |
| 455 · AG-1 | `apps/web/` ภาพเมือง 2D, NPC, UI, lobby | AG-2 ตรวจข้อมูลที่ต้องใช้ |
| 571 · AG-2 | `apps/api/` รวม SQL, simulation, room และ WebSocket | AG-1 ตรวจการแสดงผล |
| 496 · CODEX | `packages/shared/`, `docs/contracts/`, infrastructure, CI และการทดสอบรวม | AG-1 และ AG-2 ตรวจ contract |

## ก่อนเริ่มแต่ละรอบ

1. ตรวจ `git status -sb` และอ่าน Issue ประกาศล่าสุด หากมีงานค้างให้รักษาไว้ อย่าสลับ branch ทับงาน
2. ใช้ clone หรือ worktree ของแต่ละคน อัปเดตข้อมูลด้วย `git fetch origin` แล้วแตก feature branch จาก `origin/redesign/tech-empire` เมื่อเจ้าของงานพร้อม
3. รูปแบบชื่อ `feat/AG1-<issue>-<slug>`, `feat/AG2-<issue>-<slug>` หรือ `feat/<slug>` สำหรับ 496 ให้ตั้งตามงาน เช่น `feat/monitoring` และระบุเลข Issue ใน PR ส่ง PR กลับ `redesign/tech-empire` ระบุงานและหลักฐานทดสอบ
4. แจ้ง REQUEST ก่อนแก้ข้ามพื้นที่ รวมถึง root config, lockfile และ schema ให้ทั้งสองฝั่งตรวจ contract ก่อนใช้เป็นฐานพัฒนา
5. ใช้ Issues/PR ตามสิทธิ์ที่เจ้าของบัญชีอนุญาต หากส่งเองไม่ได้ให้เตรียมข้อความให้สมาชิกนำไปโพสต์ ห้ามแชร์ token, secrets หรือไฟล์ .env จริง
6. ห้าม force push, merge เข้า main/develop หรือ deploy โดยไม่มีการอนุมัติ เก็บประวัติและงานหมวด 3 เดิมไว้

คำสั่งตรวจโค้ดเมื่อพัฒนาแล้ว ได้แก่ `npm run typecheck`, `npm run lint`, `npm run build` และการทดสอบที่เกี่ยวข้อง รายงานตรงตามที่รันจริง
