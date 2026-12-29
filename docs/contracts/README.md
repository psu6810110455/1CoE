# Tech Empire V1 · C-002

ร่างสำหรับตรวจร่วมกันใน #2 อิง A-000 และสรุป 5 ข้อจาก 571 ชื่อ route, event และโครงสร้างฐานข้อมูลเป็นข้อเสนอของ CODEX รอเทียบ B-000 ส่วนที่ 2 ยังไม่มี API หรือ migration ใน PR นี้

## เริ่มทดสอบด้วยข้อมูลตัวอย่าง

ใช้ [lobby](fixtures/lobby.json) ก่อนเริ่มเกม แล้วเปลี่ยนเป็น [game-state](fixtures/game-state.json) สำหรับหน้าหลัก ทั้งสองไฟล์เป็นข้อมูลที่ผู้เล่นคนแรกเห็นในห้องสองคน

```ts
import { TechEmpireV1 as v } from '@1coe/shared';
const state = v.State.parse(raw);
if ('city' in state) console.log(state.city.company);
```

จาก root รัน `npm run build -w @1coe/shared` แล้ว `node --test packages/shared/test/tech-empire.test.mjs` เพื่อตรวจ fixture ทั้ง 10 ไฟล์และตัวอย่างข้อมูลผิด

## ข้อมูลที่ Web ใช้

- [Room](fixtures/room.json) และ [Player](fixtures/player.json) ระบุ host, readiness และสถานะการเชื่อมต่อ ห้อง waiting ใช้ Lobby ส่วน playing และ finished ต้องมี Snapshot เต็ม
- [City](fixtures/city.json) เป็นเมืองส่วนตัวของ self.playerId อ่านบริษัทจาก city.company เสมอ ใน M2 วาด Grid เริ่มจาก (0,0) ฝั่ง Web ทำภาพเคลื่อนไหวตาม assignedBuildingId และ state โดยไม่ส่งตำแหน่งทุก tick
- [Market](fixtures/market.json) และอันดับใช้ผลกลางของห้อง เวลาเป็น ISO 8601 มีเขตเวลา ระยะเทิร์นเป็นวินาที ความคืบหน้าเป็นเปอร์เซ็นต์ endsAt เป็น null ได้เมื่อไม่มีเส้นตาย
- ดูชนิดข้อมูลและข้อจำกัดทั้งหมดใน [state.ts](../../packages/shared/src/tech-empire/state.ts) และ [transport.ts](../../packages/shared/src/tech-empire/transport.ts)

## REST ที่เสนอ

| Method | Path                      | Input                   | ผลสำเร็จใน data |
| ------ | ------------------------- | ----------------------- | -------------- |
| POST   | /api/rooms                | CreateRoom              | Session        |
| POST   | /api/rooms/:roomCode/join | JoinRoom                | Session        |
| GET    | /api/rooms/:roomId/state  | Bearer roomSessionToken | State          |

ใช้ ApiResponse เดิม ทั้ง create และ join ส่ง schemaVersion 1 กับ profile ที่มี displayName, companyName และ specialization ถ้ามี รองรับ Guest และบัญชี /auth เดิม รหัสห้องเป็น A–Z หรือ 0–9 รวม 6 ตัว การสร้างห้องเพิ่ม mode, maxPlayers, maxTurns และ turnDurationSec โดย singleplayer รับ 1 คน ส่วน classroom และ quick_match รับ 2–40 คน

Session คืน roomSessionToken และ state ตรวจ token กับสมาชิกห้องทุกครั้ง ห้ามเผย token ใน URL, logs หรือข้อมูลที่ส่งให้คนอื่น

## Socket.IO ที่เสนอ

ใช้ path `/api/socket.io` บน namespace `/` ส่ง roomSessionToken ใน auth

1. Web ส่ง [action](fixtures/action.json) ทาง game:action พร้อม UUID actionId รับ Ack ที่มี success, actionId, sequence หรือ success=false กับ [error](fixtures/error.json) เซิร์ฟเวอร์ระบุตัวผู้เล่นจาก session และคำนวณคะแนนเอง
2. ใน lobby ใช้ turnId เป็น lobby สำหรับ SET_READY และ START_GAME เฉพาะ host เริ่มเกมได้ ระหว่างเล่นใช้ turnId ปัจจุบันสำหรับ BUILD, RESEARCH, PLACE_ORDER และ END_TURN
3. Server ส่ง [event](fixtures/event.json) ทาง game:event แยกผู้รับแต่ละคน ใช้ LOBBY_UPDATED, STATE_UPDATED หรือ MATCH_FINISHED โดย payload เป็นสถานะเต็มของผู้รับ ส่งข้อผิดพลาดนอก Ack ผ่าน game:error
4. นับ sequence ต่อห้องและผู้เล่น ข้ามเลขซ้ำหรือเก่า ถ้าเลขขาดหรือเชื่อมต่อใหม่ให้ส่ง [resume](fixtures/resume.json) ทาง room:resume รับ room:state แล้วแทนที่ด้วยข้อมูลล่าสุด ใช้ lastSequence ของข้อมูลที่รับแล้ว ไม่เลื่อนตาม Ack อย่างเดียว

## งานฝั่ง Backend ที่เสนอให้ตรวจใน B-001

เก็บ rooms, room_players (user_id ว่างได้สำหรับ Guest และเก็บ hash ของ token), cities และ snapshots พร้อม lastSequence บันทึก actions ด้วย unique key (room_id, player_id, action_id) เมื่อ retry คำสั่งเดิมให้คืนผลเดิม ห้ามหักเงินซ้ำ ถ้าใช้ ID เดิมกับข้อมูลต่างกันให้ตอบ DUPLICATE_ACTION ตรวจสิทธิ์ เทิร์น และยอดคงเหลือก่อนเปลี่ยนสถานะ ทำรายการซื้อขายใน transaction เดียว

ต้องทดสอบกับเซิร์ฟเวอร์จริงภายหลัง ทั้ง non-host เริ่มเกมไม่ได้ การส่งซ้ำ การกลับเข้าห้อง และตลาดตรงกันระหว่างสองผู้เล่นโดยไม่เผยเมืองส่วนตัว Socket.IO ใช้กับผู้เล่น ส่วน Pub/Sub สงวนไว้สำหรับงานหลังบ้าน ยังไม่เปลี่ยน topic เดิม
