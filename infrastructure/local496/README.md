# Tech Empire · ผลทดสอบในเครื่องของ 496

ฐานเกม 3126daf รวม B-002 ทดสอบแต่ละขนาดหนึ่งรอบ ใช้ผลนี้เปรียบเทียบภายในเครื่อง ยังไม่ใช่ขีดจำกัดผู้เล่นจริง

## โครงสร้างที่ใช้ทดสอบ

```mermaid
flowchart LR
  C["ผู้เล่นจำลอง 10 / 20 / 40 คน"] -->|REST สร้างและเข้าห้อง| A[Express]
  C -->|WebSocket game:action| S[Socket.IO]
  S -->|Ack และ game:event ส่วนตัว| C
  A --> B[TechEmpireService]
  S --> B
  B --> E[Simulation Engine]
  B --> R[(Memory repository)]
  B -->|หลัง commit| S
  subgraph K["Docker Desktop · ทดสอบ HPA แยก"]
    L[20 clients] -->|localhost port-forward| P[API Pod แรก]
    M[Metrics Server] -->|CPU| H[HPA 60%]
    H --> D[Deployment 1–3 replicas]
    D --> P
    D --> N[Pod เพิ่ม]
    I[ClusterIP arena] --> P
    I --> N
  end
```

Web ของ 455 จะใช้ Vite ส่ง REST และ Socket.IO ไปยัง Backend เดียวกัน ชุดนี้ใช้ client โดยตรง ไม่มี browser หรือการวาด Grid ไม่มีการเรียก Pub/Sub, GKE หรือฐานข้อมูลภายนอก

## วัดการเล่นพร้อมกัน

จาก root บน Node 22 ขึ้นไป ติดตั้งด้วย `npm ci` แล้วรัน

```sh
npm run build -w @1coe/shared
npm run build -w @1coe/api
node scripts/load-local.mjs
```

แต่ละรอบเริ่ม API แยก process บน loopback สมาชิกเข้าห้องด้วย REST แล้วเปิด WebSocket พร้อมกัน ผู้ร่วมเล่นส่ง SET_READY เจ้าบ้านส่ง START_GAME จากนั้นทุกคนส่ง END_TURN พร้อมกันเป็นชุด 3 รอบ รอ Ack ทุกคนก่อนเริ่มรอบใหม่ ตรวจ MATCH_FINISHED ของแต่ละคนกับเจ้าของเมืองและอันดับร่วม

| ผู้เล่น | Ack สำเร็จ | p50 ms | p95 ms | สูงสุด ms | Ack/วินาที | จบเกม |
| ---- | --------- | ------ | ------ | ------- | -------- | ----- |
| 10   | 40/40     | 41.74  | 82.24  | 122.62  | 101.07   | 10    |
| 20   | 80/80     | 70.86  | 138.42 | 195.67  | 114.07   | 20    |
| 40   | 160/160   | 259.86 | 634.28 | 801.64  | 58.65    | 40    |

วัดตั้งแต่ส่งคำสั่งถึง Ack ที่ตรวจ actionId แล้ว ใช้ percentile แบบ nearest rank อัตราสำเร็จต่อวินาทีนับช่วงส่งชุดแรกถึง Ack สุดท้าย ไม่รวมสร้างห้องและจับมือ ข้อผิดพลาดคำสั่ง 0/280 หากเข้าเกมไม่ได้หรือผลจบเกมไม่ตรง สคริปต์จบด้วย error แยกจากอัตราคำสั่งล้มเหลว

ที่ 40 คน p95 สูงกว่าห้อง 20 คนประมาณ 4.6 เท่า ควรวัดเวลาที่รอ transaction ต่อห้องและขนาด snapshot ที่ส่งก่อนตัดสินใจเพิ่ม CPU การทดสอบนี้ยังแยกสาเหตุสองอย่างนั้นไม่ได้

## ทำซ้ำ HPA บน Docker Desktop

เปิด Kubernetes และ Metrics Server ให้ `kubectl --context=docker-desktop top nodes` แสดงตัวเลข ใช้ namespace ใหม่สำหรับการทดสอบเท่านั้น หยุดถ้าชื่อนี้มีอยู่แล้ว

```powershell
docker --context desktop-linux build -f apps/api/Dockerfile -t coe-local:3126daf .
kubectl --context=docker-desktop create namespace coe-perf496
kubectl --context=docker-desktop -n coe-perf496 apply -f infrastructure/local496/api.yaml
kubectl --context=docker-desktop -n coe-perf496 rollout status deployment/arena
.\infrastructure\local496\measure.ps1
```

หลังเก็บผล ตรวจว่า namespace มีเฉพาะทรัพยากรทดสอบที่สร้างเองแล้วจึงลบด้วย `kubectl --context=docker-desktop delete namespace coe-perf496` ใช้ image นี้สำหรับ local test เท่านั้น

## ผล Kubernetes · ห้องละ 20 คน

| เทิร์น | สำเร็จ     | จบเกม | วินาที   | Ack/s | p50 ms | p95 ms  | สูงสุด ms |
| ---- | --------- | ----- | ------ | ----- | ------ | ------- | ------- |
| 30   | 620/620   | 20    | 27.79  | 22.31 | 395.29 | 878     | 1309.09 |
| 90   | 1820/1820 | 20    | 112.39 | 16.19 | 522.12 | 1209.91 | 2095.67 |

ใช้ deployment เดียวกันสองรอบ 30 เทิร์นเป็นการทดลองเริ่มต้น สคริปต์ปัจจุบันตั้งไว้ 90 เทิร์น ระบบเพิ่มจาก 1 เป็น 2 หลังรอบสั้นจบ แล้วเป็น 3 ระหว่างรอบยาว ยืนยัน Deployment Ready 3/3 และไม่มี restart ในช่วงที่ตรวจ

| เวลาไทย 30 ธ.ค. 2026 | ข้อสังเกต                                                             |
| -------------------- | ------------------------------------------------------------------- |
| 13:04:26             | ก่อนเริ่ม 1 Pod ใช้ CPU 1m และ RAM 27 MiB                               |
| 13:04:56             | Pod เดิมใช้ CPU 501m และ RAM 44 MiB                                   |
| 13:05:35             | SuccessfulRescale เป็น 2                                             |
| 13:06:35             | SuccessfulRescale เป็น 3                                             |
| 13:07:35             | CPU สาม Pod ประมาณ 500m, 2m, 1m และ RAM 46, 26, 27 MiB รวม 99 MiB   |
| 13:08:35             | SuccessfulRescale กลับเป็น 1 หลังโหลดหยุด ตรวจ Deployment Ready 1/1 แล้ว |

[ข้อมูลทั้งห้ารอบสำหรับทำกราฟ](results.csv) รวม 2,720 คำสั่ง ทุกคำสั่งได้รับ Ack สำเร็จ แต่ readiness probe ของ Pod แรกหมดเวลา 14 ครั้งระหว่างการทดลอง มี connection refused ช่วงเริ่ม Pod ด้วย การต่อผ่าน port-forward ข้าม Service จึงยังใช้ยืนยันความพร้อมรับผู้เล่นใหม่ผ่าน Service ไม่ได้ ควรวัดเวลาที่ event loop ติดงาน ตรวจ readiness และทดสอบผ่าน Service อีกครั้งก่อนใช้งานจริง

## FinOps สำหรับทดสอบในเครื่อง

- ตั้ง request ต่อ Pod ที่ 100m CPU และ 128 MiB RAM จำกัดสูงสุด 500m และ 384 MiB ค่าเป้าหมาย HPA 60% จึงเท่ากับ CPU เฉลี่ย 60m ต่อ Pod ใช้ช่วงรอก่อนลด 30 วินาที แต่เวลาจริงขึ้นกับการตรวจของ controller และรอบเก็บ metrics
- ถ้าคง 1 Pod หนึ่งชั่วโมงจะจอง 0.1 vCPU-hour และ 0.125 GiB-hour เทียบกับ 3 Pods ที่จอง 0.3 vCPU-hour และ 0.375 GiB-hour เมื่อกลับเหลือ 1 จึงลดทรัพยากรที่จองได้ 66.7% เทียบกับเปิด 3 ตลอดช่วงเดียวกัน ตัวเลขนี้เป็นการเทียบ request ไม่ใช่ยอดเงินประหยัดจริง
- สำหรับการประมาณค่า compute ด้วยราคาที่ทีมเลือก ให้รวมเวลาเป็น pod-hours แล้วคูณด้วย (0.1 × ราคาต่อ vCPU-hour + 0.125 × ราคาต่อ GiB-hour) เฉพาะกรณีผู้ให้บริการคิดจาก request เท่านี้จริง แยกค่าเครือข่าย ฐานข้อมูลและค่าบริการอื่น การทดสอบนี้ไม่มีคำสั่งสร้างทรัพยากรบน Cloud และไม่ได้ตรวจ Billing
- ใช้ ClusterIP และ port-forward ระบุ docker-desktop ทุกคำสั่ง จำลองห้องเดียวใน Pod แรกเพื่อรักษาสถานะ ห้ามสรุปว่า Pod ที่เพิ่มช่วยแบ่งโหลดเกมห้องเดิม เพราะแต่ละ Pod มีหน่วยความจำของตัวเอง และ WebSocket เดิมยังเชื่อมอยู่ที่เดิม
- ก่อนลองหลาย Pod กับผู้เล่นจริง ให้จัดการสถานะห้องร่วมกัน การส่ง event ข้าม instance และสิทธิ์ประมวลผลเทิร์นให้มีเจ้าของเดียว แล้วทดสอบ reconnect ข้าม Pod หากยังใช้ memory ให้คงห้องจริงไว้บน instance เดียว
