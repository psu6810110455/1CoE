# Hybrid Cloud Deployment Guide (Vercel + Render + Neon + GCP)

สถาปัตยกรรม Hybrid / Multi-Cloud ของ **เกิดใหม่เป็น 1 ใน CoE**:

| Layer | Cloud Provider | Region | Role |
|---|---|---|---|
| **Frontend (SPA + CDN)** | **Vercel** (`vercel.json`) | Global Edge | เสิร์ฟ `apps/web` (React + Vite) |
| **Backend API (Docker)** | **Render** (`render.yaml`) | Singapore | รัน `apps/api` Container (`CLOUD_PROVIDER=render`) |
| **Database (PostgreSQL)** | **Neon** (Serverless Postgres) | `ap-southeast-1` | เก็บ `users`, `game_saves`, `memorials` (auto-suspend) |
| **Secondary / Failover** | **GCP Cloud Run + Firestore** | `asia-southeast3` | Backup Cloud จาก [DEPLOY_CHECKLIST.md](./DEPLOY_CHECKLIST.md) |

---

## 1. สร้าง Database บน Neon (Serverless Postgres)

1. ไปที่ [console.neon.tech](https://console.neon.tech) → **New Project**
   - Name: `1coe-life-sim`
   - Region: **AWS Asia Pacific (Singapore)** (`ap-southeast-1`)
2. คัดลอก **Connection String** (แบบ Pooled):
   ```
   postgresql://<user>:<password>@<host>-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   ```
3. ตาราง (`users`, `game_saves`, `memorials`) จะถูกสร้างให้อัตโนมัติตอน API บูตครั้งแรก (หรือรันเองจาก `apps/api/sql/schema.sql`)

---

## 2. Deploy Backend API บน Render (ผ่าน `render.yaml`)

1. ไปที่ [dashboard.render.com](https://dashboard.render.com) → **New → Blueprint**
2. เชื่อม GitHub repo `psu6810110455/1CoE` (Render จะอ่าน `render.yaml` อัตโนมัติ)
3. กรอก Environment Variables ที่ตั้ง `sync: false`:
   - `DATABASE_URL` = Connection String จาก Neon
   - `ALLOWED_ORIGIN` = URL ของ Vercel เช่น `https://1coe.vercel.app` (ใส่หลายโดเมนคั่นด้วย `,` ได้)
4. รอ Deploy เสร็จแล้วทดสอบ `https://<your-render-service>.onrender.com/api/health`
   - ควรได้ `"apiProvider": "render"`, `"dbProvider": "neon-serverless-postgres"`, `"dbStatus": "connected"`

---

## 3. Deploy Frontend บน Vercel (ผ่าน `vercel.json`)

1. ไปที่ [vercel.com/new](https://vercel.com/new) → Import repo `psu6810110455/1CoE`
2. ตั้งค่า Environment Variable:
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com/api`
3. กด **Deploy** (Vercel จะใช้ `vercel.json` รัน `npm run build -w @1coe/shared && npm run build -w @1coe/web` อัตโนมัติ)
4. กลับไปอัปเดต `ALLOWED_ORIGIN` บน Render ให้ตรงกับโดเมนจริงของ Vercel (เช่น `https://1coe-xxx.vercel.app`)

---

## 4. ตรวจสอบตอนพรีเซนต์ (Hybrid Cloud + Multiusers)

- เปิดหน้าเว็บ Vercel → กด **"เข้าสู่ระบบ / เซฟคลาวด์"** (หรือแท็บ **"คลาวด์"**)
- การ์ด **Hybrid Cloud Status** จะแสดงสดว่า Frontend รันบน `*.vercel.app`, API รันบน `render`, และ Database เชื่อมต่อ `neon-serverless-postgres`
- สมัครสมาชิก 2 บัญชี (เช่น รหัสนักศึกษาเพื่อนในกลุ่ม) → บันทึก **Cloud Save** → ล็อกอินจากอีกเครื่อง/อีกเบราว์เซอร์เพื่อโหลดเซฟเดิมต่อได้ทันที
