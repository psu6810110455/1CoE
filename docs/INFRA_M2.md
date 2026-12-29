# M2 · เริ่ม A-002 และ B-002

รันจาก root ด้วย Node 22 และ npm

```sh
npm ci
npm run dev
```

คำสั่ง dev สร้าง @1coe/shared ก่อนเปิด API (4000) และ Web (5173) หากแยก terminal ใช้ npm run dev:api และ npm run dev:web จาก root เช่นกัน หาก API ใช้พอร์ตอื่น ตั้ง VITE_API_PROXY_TARGET ให้ตรงกับ HTTP origin ของ API

- 571 ใช้ Server จาก socket.io กับ HTTP server เดียวกับ Express ตั้ง path จาก TechEmpireV1.socketPath และตรวจ socket.handshake.auth ด้วย TechEmpireV1.SocketAuth แล้วตรวจ session จริงก่อนเข้าห้อง
- 455 ใช้ io จาก socket.io-client เชื่อม origin เดียวกับหน้าเว็บ ตั้ง path เป็น TechEmpireV1.socketPath และ auth เป็น { roomSessionToken } ใช้ namespace / ห้ามใส่ token ใน URL
- npm run test:socket เปิด Vite และเซิร์ฟเวอร์จำลองบน loopback แล้วทดสอบ REST, polling และ WebSocket ด้วยสอง client ขั้นนี้ยังไม่ทดสอบ gameplay หรือ reconnect

## Docker และ Render

```sh
docker build -f apps/api/Dockerfile -t coe-api:local .
```

ใช้ root เป็น build context ทั้งในเครื่องและ Render ตั้ง Dockerfile เป็น ./apps/api/Dockerfile หากเคยตั้ง Root Directory ใน dashboard เป็น apps/api ให้เปลี่ยนกลับเป็น root ก่อน deploy ตรวจ environment ของ service เดิมโดยไม่ใส่ secrets ใน image ทดสอบ GET /api/health หลังเปิด service และตรวจ POST /api/rooms เมื่อรวม B-001 แล้ว

C-003 จะทดสอบเกมจริงในสองเบราว์เซอร์หลัง A-002 และ B-002 พร้อม
