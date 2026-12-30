# C-003 · ทดสอบก่อนเชื่อม UI

ใช้กับโค้ด B-002 ใน PR #8 (fa54e4d) หรือใหม่กว่า ต้องมี apps/api/src/server.ts ก่อนรัน หากยังไม่รวม #8 ให้คัดลอก scripts/c003-realtime.test.mjs ไปที่ scripts ในสำเนาของ B-002 แล้วรันจาก root

```sh
npm ci
npm run build -w @1coe/shared
npx --no-install tsx --test scripts/c003-realtime.test.mjs
```

1. สร้างห้องผ่าน REST ใช้ Socket.IO สอง client ตัดการเชื่อมต่อ guest แล้วต่อใหม่ ตรวจลำดับและเจ้าของเมือง ส่ง END_TURN สองรอบ เทียบอันดับและรางวัล บันทึกเวลา Ack ของคำสั่งที่ส่ง จำนวนคำสั่งผิดพลาด และเวลาจากเริ่มต่อใหม่ถึงรับ state
2. สร้างห้องเทิร์นละ 2 วินาที เริ่มเกม ปิด gateway และ service แล้วสร้างใหม่โดยใช้ MemoryTechEmpireRepository ตัวเดิม ต่อทั้งสอง client กลับมา รอเลย endsAt 600 ms ตรวจว่า turnNumber เป็น 2

ที่ fa54e4d เคสแรกผ่าน เคสสองได้ 1 แทน 2 ซ้ำสองรอบ ควรกู้ timer จากสถานะห้องหลัง restart และเมื่อ resume ใช้ expectedTurnId กัน resolve ซ้ำ ทดสอบว่าห้องที่หมดเวลาแล้วเดินต่อได้โดยไม่มีคำสั่งใหม่

นี่เป็นการจำลองข้อมูลที่อยู่ข้ามการสร้าง server ใหม่ใน process เดียว ยังต้องทดสอบ PostgreSQL และ UI สองเบราว์เซอร์แยกต่างหาก

## ตรวจซ้ำที่ c50937e (รวมใน 3126daf)

ผ่านทั้งสองกรณีติดต่อกันสองรอบ Reconnect ใช้ 29 และ 23 ms ตามลำดับ ทุกรอบได้ Ack ครบ 5 คำสั่ง เทิร์นหลังรีสตาร์ตเลื่อนไป 2 แล้ว ดู [ผลจำลองหลายคนและการวัด HPA](../infrastructure/local496/README.md)
