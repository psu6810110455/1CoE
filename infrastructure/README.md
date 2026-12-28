# 1CoE หมวด 3 — ทดสอบ Infrastructure ในเครื่อง

## ผลที่ทดสอบด้วยมือเมื่อ 28 ธันวาคม 2569

ผลจากหน้าจอของ 496 ใช้ข้อมูลจำลองและเว็บ Nginx ยังไม่ได้เชื่อมตัวเกม

| หัวข้อ | สภาพแวดล้อม | หลักฐาน |
| --- | --- | --- |
| Pub/Sub | Google Cloud | ส่ง LIFE_ENDED ของ COE-001 ครั้งเดียว ทั้งสอง Subscription รับ Message ID เดียวกันและ ACK สำเร็จ |
| Kubernetes | Docker Desktop | Pod ของ coe-web ขึ้น 1/1 Running และเปิด Nginx ผ่าน localhost:8080 ได้ |
| Autoscaling | Docker Desktop | CPU เพิ่มถึง 200% ของ request แล้ว HPA ขยายจาก 1 เป็น 3 Pods ก่อนลดเหลือ 1 หลังโหลดหยุด พบ SuccessfulRescale ทั้งสองครั้ง |
| Load Balancer | Docker Desktop | ทดสอบแยกโดยตั้งขั้นต่ำ 3 Pods ชั่วคราว คำขอ 30 ครั้งได้ HTTP 200 ทั้งหมด Access Log ของ Pod ลงท้าย bvbh7, qpnrp, tmslv นับได้ 12, 8, 10 ครั้งตามลำดับ |

## ผลการรัน test-local.ps1 บน Docker Desktop วันที่ 28 ธันวาคม 2569

| การทดสอบ | หลักฐานจากการรันสคริปต์ | ผล |
| --- | --- | --- |
| Autoscaling | 20:48:33 พร้อม 1 Pod → 20:50:03 พร้อม 3 Pods → 20:54:54 พร้อม 1 Pod โดย HPA บันทึก SuccessfulRescale ทั้งสองทิศทาง | ผ่าน |
| Traffic | ส่ง 30 คำขอ ได้ HTTP 200 ครบทุกครั้ง ตรวจรหัสคำขอใน Access Log พบ 6, 10 และ 14 ครั้งในแต่ละ Pod รวม 30 ครั้ง | ผ่าน |

รอบ Traffic ตั้งขั้นต่ำเป็น 3 ชั่วคราวเพื่อทดสอบการกระจายคำขอโดยเฉพาะ
หลังจบสคริปต์ HPA แสดง MINPODS=1, MAXPODS=3 และ REPLICAS=1 ส่วนค่า CPU ยังขึ้น `<unknown>` ขณะเก็บภาพ

บน GKE สร้างคลัสเตอร์ coe-cluster แล้ว แต่ยังไม่ได้ทดสอบเว็บ HPA และ Load Balancer บน GKE

## แผนภาพการทดสอบ

```mermaid
flowchart TB
  subgraph Local["Docker Desktop · default"]
    HTTP["curl → localhost:80"] --> S["Service coe-web · LoadBalancer"]
    S --> P["Nginx Pods · app=coe-web"]
    D["Deployment coe-web"] --> P
    M["Metrics Server"] -->|CPU| H["HPA · 60% · 1–3 Pods"]
    H -->|replicas| D
  end
  subgraph Cloud["Google Cloud · ทดสอบแยกด้วย CLI"]
    CLI["gcloud publish"] --> T["coe-life-ended"]
    T --> A["coe-summary-sub"]
    T --> B["coe-stats-sub"]
    A --> X["Pull + ACK ฝั่งสรุป"]
    B --> Y["Pull + ACK ฝั่งสถิติ"]
  end
```

## ตรวจไฟล์แบบออฟไลน์

ใช้ PowerShell จากโฟลเดอร์หลักของ Repo บน Branch `feat/cloud-infrastructure`
สามคำสั่งนี้แสดงผลในเครื่อง ไม่สร้างทรัพยากรบน Cloud

```powershell
kubectl kustomize infrastructure/kubernetes
./infrastructure/pubsub/setup.ps1
./infrastructure/test-local.ps1
```

## Kubernetes

ไฟล์ `kubernetes/kustomization.yaml` รวมทรัพยากร 3 รายการสำหรับตรวจสอบพร้อมกัน

| ไฟล์ | หน้าที่ | จุดตรวจ |
| --- | --- | --- |
| deployment.yaml | รัน Nginx ชั่วคราว เริ่มต้น 1 Pod | ตรวจ HTTP GET / ที่พอร์ต 80 ก่อนรับ traffic |
| hpa.yaml | ปรับจำนวน Pod ของ Deployment coe-web ระหว่าง 1–3 | เป้าหมาย CPU เฉลี่ย 60% ของ request 250m หรือ 150m ต่อ Pod ต้องมี CPU metrics |
| service.yaml | ส่ง HTTP ผ่าน TCP 80 ไปยังพอร์ตชื่อ http | selector ต้องตรงกับ label ของ Pod คือ app=coe-web |

**ระวังค่าใช้จ่าย** การนำชุดนี้ไปใช้บน GKE จะรัน Pod และอาจสร้าง Load Balancer สาธารณะ
พร้อมค่าใช้จ่าย เฉพาะตอนพร้อมทดสอบจึงค่อยเปิด Service ภายนอก
การรวม YAML ในเครื่องยังไม่ยืนยันว่า GKE รับค่าได้หรือ HPA ขยาย Pod จริง

## Pub/Sub

สคริปต์แสดงแผนสำหรับโปรเจกต์ `sda-1coe-496` ตามค่าเริ่มต้น
Topic `coe-life-ended` รับเหตุการณ์ LIFE_ENDED แล้วส่งต่อให้สอง Subscription

- `coe-summary-sub` สำหรับสรุปชีวิต
- `coe-stats-sub` สำหรับสถิติ

สวิตช์ `-Apply` จะเรียก gcloud จริง ต้องเปิด Pub/Sub API และมีสิทธิ์อ่านและสร้างทรัพยากรก่อน
ใช้ `-ProjectId` เพื่อเลือกโปรเจกต์ตอนรวมงาน สคริปต์สร้างเฉพาะรายการที่ขาดและหยุดหากชื่อ Subscription เดิมผูกกับ Topic อื่น
สคริปต์ไม่ส่งข้อความ ไม่ดึงข้อความ และไม่ลบทรัพยากร

## สาธิตในเครื่องด้วย PowerShell

ใช้ Docker Desktop Kubernetes, kubectl, curl.exe และ Metrics Server ที่อ่าน CPU ได้
ตัวอย่างนี้ใช้ namespace default และพอร์ต 80 ในเครื่อง ตรวจว่าไม่มีบริการอื่นใช้พอร์ตเดียวกัน
การทดสอบเดิมใช้ --kubelet-insecure-tls เฉพาะเครื่องทดลองเพราะใบรับรองไม่มี IP SAN
อย่านำค่านี้ไปใช้บน GKE เพราะจะปิดการตรวจสอบใบรับรอง kubelet

### 1. ตรวจระบบและเตรียมเว็บ

ถ้ามีเว็บและ HPA พร้อมอยู่แล้ว ข้ามคำสั่ง apply ได้ คำสั่งนี้เปลี่ยนทรัพยากรใน Docker Desktop

```powershell
Set-Location D:\1inCoE
kubectl --context=docker-desktop get nodes
kubectl --context=docker-desktop top nodes
kubectl --context=docker-desktop -n default apply -k infrastructure/kubernetes
kubectl --context=docker-desktop -n default rollout status deployment/coe-web
kubectl --context=docker-desktop -n default get pods,svc,hpa
kubectl --context=docker-desktop -n default top pods
curl.exe --noproxy "*" -I http://localhost/
```

ถ้า top ยังอ่าน CPU ไม่ได้ ให้ตรวจ log ก่อนสาธิต

```powershell
kubectl --context=docker-desktop -n kube-system logs deployment/metrics-server --tail=20
```

### 2. ทดสอบ HPA

ติดตามใน Terminal แรก กด Ctrl+C เพื่อจบการติดตาม

```powershell
kubectl --context=docker-desktop -n default get hpa coe-web -w
```

เปิด PowerShell อีกหน้าต่างที่โฟลเดอร์ Repo แล้วรันทีละชุด
สคริปต์ใช้ CPU ใน Pod เดียว 90 วินาที รอ 3 Pods พร้อม แล้วรอให้ลดเหลือ 1
เก็บภาพ Events ที่แสดง SuccessfulRescale การลดจำนวนอาจรอหลายนาที

```powershell
./infrastructure/test-local.ps1 -Test Autoscaling
kubectl --context=docker-desktop -n default describe hpa coe-web
```

### 3. ทดสอบการกระจายคำขอ

รอให้การทดสอบ HPA จบก่อน สคริปต์ตั้งขั้นต่ำเป็น 3 ชั่วคราว ส่ง 30 คำขอแยกการเชื่อมต่อ
แล้วตรวจรหัสคำขอจาก log ทั้งสาม Pod ต้องพบครบ 1–30 และทุก Pod ได้รับคำขอ จำนวนต่อ Pod อาจต่างกันในแต่ละรอบ

```powershell
./infrastructure/test-local.ps1 -Test Traffic
kubectl --context=docker-desktop -n default get hpa coe-web
```

สคริปต์คืนขั้นต่ำเป็น 1 ใน finally หากปิด Terminal กลางทางแล้ว MINPODS ยังเป็น 3 ให้คืนค่าด้วย

```powershell
kubectl --context=docker-desktop -n default patch hpa coe-web --type=merge -p 'spec: {minReplicas: 1}'
```

## สาธิต Pub/Sub บน Cloud แยกจากการทดสอบในเครื่อง

คำสั่งด้านล่างใช้บริการจริงและอาจใช้เครดิต ใช้เฉพาะตอนสาธิตกับ Topic และ Subscription ทดสอบที่มีอยู่
ตรวจว่าไม่มีข้อความของผู้อื่นค้างอยู่ เพราะ --auto-ack ยืนยันข้อความที่ดึงได้แม้เป็นข้อความเก่า

```powershell
$project = 'sda-1coe-496'
gcloud pubsub topics list-subscriptions coe-life-ended --project=$project
gcloud pubsub topics publish coe-life-ended --project=$project --message="LIFE_ENDED COE-001"
gcloud pubsub subscriptions pull coe-summary-sub --project=$project --limit=1 --auto-ack
gcloud pubsub subscriptions pull coe-stats-sub --project=$project --limit=1 --auto-ack
```

ตัวอย่างสั้นนี้ส่งข้อความธรรมดาแทน JSON เดิม เปรียบเทียบ Message ID ทั้งสามผลลัพธ์พร้อม ACK_STATUS
ถ้ายังไม่มีข้อความให้ลองดึงอีกครั้งเฉพาะฝั่งที่ยังไม่ได้รับ

## เมื่อต้องรวมกับเกม

Nginx ยังแยกจาก Pub/Sub และตัวเกม ให้ตกลงกับทีมก่อนว่าจะรันบริการใดบน GKE
แล้วจึงปรับ image, port, readiness probe และทรัพยากรให้ตรงกับบริการนั้น
เก็บผลทดสอบ Pod Ready, การเปลี่ยนจำนวน replicas, การเข้าถึง Service และ Message ID จากทั้งสอง Subscription แยกกัน
