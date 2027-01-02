# ตรวจสถานะ Tech Empire และเตือนงบ

ใช้ Node 22 และ GNU Make ที่ราก repo เริ่มด้วย `make install` และ `make dev` แล้วเปิดอีก terminal สำหรับตรวจสถานะ ถ้าไม่มี Make ให้ใช้คำสั่ง Node ด้านล่างได้โดยตรง

| คำสั่ง | งาน |
|---|---|
| make build / make check | สร้างทุก workspace / ตรวจ secrets, types และ lint |
| make test | build และรัน tests รวม ใช้ TEST_DATABASE_URL และ TEST_REDIS_URL เฉพาะฐานทดสอบที่ทิ้งได้ ถ้าไม่ตั้งจะข้ามส่วนที่ต้องใช้บริการจริง |
| make loadtest | ผู้เล่นจำลอง 10/20/40 คนบน API memory ในเครื่อง |
| make ops-test | node --test scripts/monitor.test.mjs |
| make health | node scripts/monitor.mjs check |
| make monitor | node scripts/monitor.mjs watch |
| make budget | node scripts/monitor.mjs budget |

ใช้ HEALTH_URL เป็น URL เต็มของ /api/health ค่าเริ่มต้น http://127.0.0.1:4000/api/health ใช้ HTTPS เมื่อออกนอกเครื่อง ห้ามใส่ token ใน URL ตรวจทั้ง HTTP และ data.status, dbStatus, redisStatus เพราะ HTTP 200 อาจยัง degraded ได้ not_applicable ใช้ได้ในโหมด memory จึงต้องตรวจการตั้งค่า PostgreSQL/Redis แยกก่อนเปิดจริง

โหมด watch รอ 15 วินาทีหลังแต่ละรอบ ตัดเวลารอที่ 5 วินาที แจ้งเตือนเมื่อผิดพลาดติดกันสามครั้ง และแจ้งฟื้นตัวครั้งเดียว หยุดด้วย Ctrl+C สถานะไม่เก็บข้ามการรีสตาร์ต ควรรันตัวตรวจแยกจากเซิร์ฟเวอร์ที่เฝ้าอยู่ เก็บผล JSON ต่อบรรทัดในเครื่องได้ด้วย PowerShell

```powershell
node scripts/monitor.mjs watch | Tee-Object -FilePath health.log
```

ค่าเริ่มต้นแจ้งทาง terminal เท่านั้น หากทีมอนุมัติให้ส่งภายนอก ให้ตั้ง ALERT_WEBHOOK_URL ผ่าน secret ของตัวตรวจ ใช้ปลายทาง HTTPS ที่รับ POST JSON ฟิลด์ content ห้ามเก็บ URL จริงใน Git หรือ VITE_* ส่งเฉพาะชื่อระบบและเหตุการณ์ หากส่งไม่สำเร็จในโหมด watch จะลองอีกครั้งเมื่อยังเข้าเงื่อนไขในรอบถัดไป

## งบแบบกรอกยอดเอง

ตัวอย่างสมมติใน PowerShell สำหรับเครื่องที่ไม่ได้ตั้ง webhook

```powershell
$env:SPEND_THB='85'
$env:BUDGET_THB='100'
node scripts/monitor.mjs budget
```

กรอกยอดสะสมและงบงวดเดียวกันเป็นบาท เตือนที่ 80% และแจ้งถึงงบเมื่อครบ 100% คำสั่งครั้งเดียวคืนรหัส 0 ปกติ, 1 เตือน, 2 ค่าตั้งต้นหรือส่งแจ้งเตือนผิดพลาด รันซ้ำอาจส่งซ้ำ ไม่มีการอ่านบิล Cloud อัตโนมัติหรือจำกัดการใช้เงิน

ก่อนสาธิตจริง ให้เลือกผู้ให้บริการ ยืนยันงบและช่องทางแจ้งเตือน ตั้งกฎจากบิลจริง แล้วทดสอบการรับข้อความและการฟื้นตัว เก็บหลักฐานโดยปิดบัง secrets
