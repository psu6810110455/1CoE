# ตรวจการเชื่อมต่อ Tech Empire ก่อนนัดเล่น

ใช้ Node 22 และรันจากราก repo หลัง npm ci จุดตรวจนี้ไม่สร้างห้องหรือแก้ข้อมูลผู้เล่น เปิดเฉพาะการเชื่อมต่อชั่วคราว ใช้กับปลายทางของทีมที่ได้รับอนุญาตเท่านั้น

1. 455 ยืนยัน URL จริงของเว็บ เช่น https://game.example.org และตั้ง VITE_API_BASE_URL ก่อน build หน้าเว็บ ต้องลงท้าย /api แม้ใช้ proxy
2. 496 กำหนด ALLOWED_ORIGIN บน API ให้ตรง origin ของเว็บ ไม่มี path หรือเครื่องหมาย / ท้ายโดเมน ตรวจ STORAGE_MODE=postgres, DATABASE_URL, REDIS_URL และ AUTH_SECRET ผ่านตัวจัดการ secrets ตั้งค่าเฉพาะฝั่ง server อย่าส่ง secrets ในแชท
3. หากใช้ proxy ให้ 571 ตั้ง TARGET_URL ตามคู่มือ proxy และส่งต่อ /api/rooms, /api/health, /api/socket.io/ พร้อม OPTIONS, Origin, polling และ WebSocket upgrade ทดสอบผ่าน URL สาธารณะที่เว็บใช้
4. 496 ตรวจด้วยคำสั่งด้านล่าง เปลี่ยนโดเมนตัวอย่างเป็นของจริง WEB_ORIGIN ใช้เฉพาะตัวตรวจ

```powershell
$env:WEB_ORIGIN='https://game.example.org'
$env:VITE_API_BASE_URL='https://api.example.org/api'
node scripts/deployment-check.mjs
```

ผ่านเมื่อรายงาน ready=true และ exit code 0 ถ้าเว็บกับ API คนละ origin ตรวจ CORS preflight POST พร้อม Authorization และ Content-Type จากนั้นตรวจ JSON ของ health พร้อม PostgreSQL และ Redis แล้วเปิด Engine.IO บนเส้นทาง Socket.IO แยก polling และ WebSocket สองครั้ง ชุดนี้ตรวจการเชื่อมต่อเบื้องต้น ยังไม่ได้ตรวจ login, การสลับ transport ใน session เดียว, routing ระหว่าง replica หรือการเล่นเกม

## ทดสอบซ้ำในเครื่อง

```powershell
npm run build
node --test scripts/deployment-check.test.mjs
```

ทดสอบด้วย API memory ที่ loopback เท่านั้น รวมการปฏิเสธ origin ที่ไม่อนุญาต, URL ขาด /api และการใช้ memory แทนฐานข้อมูลจริง คำเตือน cors_rejected เกิดจากกรณีทดสอบเชิงลบ

## ตรวจร่วมกัน 3 คน

- 496 เปิด Classroom Battle บนเว็บจริง เก็บรหัสห้องและเปิด Projector
- 455 สแกน QR จากมือถือจริง ตรวจว่าลิงก์ชี้โดเมนเว็บจริงและชื่อขึ้นบนจอ Host
- 571 เข้าด้วยรหัส เล่นหนึ่งเทิร์น ตัดเน็ตแล้วกลับเข้าห้องเดิม ตรวจว่าเมืองและยอดเงินถูกต้อง
- เล่นจนจบ เทียบอันดับทั้งสามจอ เก็บภาพและเวลาโดยปิดบังข้อมูลส่วนตัว หากต่อไม่ได้ให้เก็บ HTTP status และชื่อขั้นตอนที่ผิดพลาด ห้ามแนบ token

ผลซ้อมฐาน 583f6a2 ในเครื่อง: ทดสอบหน้าเว็บที่ build แล้วกับ API คนละพอร์ต ใช้ Edge สาม instance รวม viewport 390 × 844 เข้าเกมด้วยลิงก์ เปิด Projector ตัดการเชื่อมต่อทั้งสาม กลับมาเล่นจบสามเทิร์นและเปิดคะแนนครบ ใช้ memory สำหรับรอบ UI ส่วนการตรวจ PostgreSQL 16 และ Redis 7 ทำแยกด้วย Docker ชั่วคราว ยังค้างการเล่นบนมือถือและโดเมนจริง
