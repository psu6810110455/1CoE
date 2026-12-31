# 1CoE: Tech Empire — Cloud IAM & Database Backup Security Guide (571 / AG-2)

เอกสารออกแบบและคู่มือปฏิบัติการสำหรับ **Category IV: `IAM` + `Backup` (คู่กับ `Security`)** ในมุมมอง **Defense-in-Depth Cybersecurity** (CIA Triad) ของโปรเจกต์ **1CoE: Tech Empire**

> **หลัก FinOps สำคัญ (ประหยัดเครดิต 50 USD ของทีม):**
> - **GCP IAM (Service Accounts & Custom/Predefined Roles):** **ฟรี 100% (0 USD)**
> - **GCP Secret Manager:** Free Tier ฟรี 6 active secret versions + 10,000 access operations/เดือน (**0 USD**)
> - **Logical DB Backup (`db-backup-cli.ts`) + Google Cloud Storage (GCS Standard):** ฐานข้อมูลเกมขนาดไม่กี่ KB–MB มีค่าใช้จ่าย **< 0.01 USD/เดือน** (หรือ **0 USD** ใน Always Free Tier) — ยังไม่สั่งสร้างทรัพยากรบน Cloud จนกว่าทีมจะประชุมยืนยันผู้ให้บริการ

---

## 1. Defense-in-Depth Security Architecture (CIA Triad Mapping)

```mermaid
flowchart TB
    subgraph Edge["Edge Security (571 · Deployed on GCP 1coe-security)"]
        Proxy["Cloud Run coe-security-proxy (Nginx) · Rate Limit 429 + Security Headers"]
    end

    subgraph IAM["Identity and Access Control (Category IV: IAM)"]
        SAProxy["sa-coe-proxy-runtime · Zero DB/Admin Rights"]
        SAApi["sa-coe-api-runtime · Secret Accessor + Logs/Metrics Only"]
        SABackup["sa-coe-db-backup · Write-Only GCS Object Creator (No Delete)"]
        PGIam["PostgreSQL 3-Role RBAC · coe_api_runtime (DML) / coe_backup_reader (SELECT) / coe_migrator"]
    end

    subgraph App["Application and DevSecOps (Category IV: Security)"]
        DevSec["GitHub Actions Trivy Scan + Husky check-secrets.mjs"]
        ApiSec["Non-Root Docker + Dual Token Isolation + Room Isolation"]
    end

    subgraph BackupDR["Backup and Disaster Recovery (Category IV: Backup & Snapshot)"]
        PG[("PostgreSQL 16 (10 Tables) · REPEATABLE READ READ ONLY Snapshot")]
        CLI["db-backup-cli.ts (gzip + SHA-256 Manifest) · Fail-Closed Tamper Check"]
        GCS[("GCS Backup Bucket / Neon PITR · Object Versioning + Write-Only SA")]
    end

    Proxy -->|"HTTPS + WSS /api/socket.io/"| ApiSec
    SAProxy -.->|"runs as"| Proxy
    SAApi -.->|"runs as"| ApiSec
    ApiSec -->|"coe_api_runtime (No DROP/TRUNCATE)"| PG
    DevSec -.->|"gates every PR"| ApiSec

    PG -->|"coe_backup_reader (SELECT only)"| CLI
    SABackup -.->|"runs as"| CLI
    CLI -->|"archive.json.gz + manifest.json (SHA-256)"| GCS
```

| เสาหลัก CIA Triad | การควบคุมที่ทำจริงใน 1CoE: Tech Empire | หลักฐาน / ไฟล์ใน Repo |
|---|---|---|
| **Confidentiality (ความลับ)** | GCP Least-Privilege Service Accounts, PostgreSQL 3-Role RBAC, Dual Token Isolation (`authToken` vs SHA-256 `roomSessionToken`), Private City Projection, Pre-commit Secret Scanner | `apps/api/sql/iam/least-privilege-roles.sql`, `scripts/check-secrets.mjs`, `tech-empire.service.ts` |
| **Integrity (ความถูกต้อง)** | **SHA-256 Backup Archive + Payload Manifest** (`timingSafeEqual` กันปลอมแปลงก่อน Restore), ACID `SELECT ... FOR UPDATE`, Idempotency (`room_actions`), Trivy Vulnerability Scan | `apps/api/src/modules/backup/db-backup.ts`, `tech-empire.backup-iam.test.ts`, `.github/workflows/trivy-scan.yml` |
| **Availability (ความพร้อมใช้งาน)** | Consistent Logical Backup & Atomic Single-Transaction Restore, Ransomware-Resistant Write-Only Backup SA + GCS Object Versioning, Neon Auto-Backup, Multi-Pod Failover + Turn Timer Recovery | `apps/api/scripts/db-backup-cli.ts`, `tech-empire.cluster.ts`, `infrastructure/local496/MULTIPOD.md` |

---

## 2. IAM Design — Principle of Least Privilege

### 2.1 GCP Service Account Matrix (Project: `1coe-security` หรือโปรเจกต์ตามมติทีม)

ห้ามใช้บัญชี **Owner / Editor** หรือ Default Compute Engine Service Account รันแอปเด็ดขาด — แยกบัญชีตามหน้าที่ 4 บัญชี:

| Service Account | ใช้งานกับบริการ | สิทธิ์ที่อนุญาต (Least Privilege) | สิทธิ์ที่ห้ามเด็ดขาด (Attack Surface Reduction) |
|---|---|---|---|
| `sa-coe-proxy-runtime` | Cloud Run `coe-security-proxy` (Nginx) | `roles/logging.logWriter`, `roles/monitoring.metricWriter` | **ไม่มีสิทธิ์** อ่าน Secret, DB, Storage หรือ IAM ใดๆ |
| `sa-coe-api-runtime` | Cloud Run / GKE `coe-api` | `roles/secretmanager.secretAccessor` *(เฉพาะ secret ที่ระบุ)*, `roles/logging.logWriter`, `roles/monitoring.metricWriter` | ห้าม `roles/owner`, `roles/editor`, `roles/iam.*`, `roles/storage.admin` |
| `sa-coe-db-backup` | Backup Job (`db-backup-cli.ts` / `pg_dump`) | `roles/storage.objectCreator` *(เฉพาะ bucket สำรองข้อมูล)*, `roles/secretmanager.secretAccessor` *(เฉพาะ Read-Only DB URL)* | **ห้าม `objectAdmin` หรือ `objectUser` (ไม่มีสิทธิ์ลบ/เขียนทับไฟล์สำรองเดิม — ป้องกัน Ransomware ลบ Backup!)** |
| `sa-coe-cicd-deploy` | GitHub Actions / Cloud Build Deploy | `roles/run.developer`, `roles/artifactregistry.writer`, `roles/iam.serviceAccountUser` *(เฉพาะ runtime SA)* | ห้าม `roles/owner` หรือสิทธิ์อ่าน Production DB Secrets |

### 2.2 PostgreSQL 3-Role RBAC (`apps/api/sql/iam/least-privilege-roles.sql`)

| DB Role | สิทธิ์ใน PostgreSQL | บทบาทและการป้องกัน |
|---|---|---|
| `coe_api_runtime` | `SELECT, INSERT, UPDATE, DELETE` เฉพาะ 10 ตาราง | รันโดย API Pods — แม้เกิด SQLi หรือ credential รั่ว **ไม่สามารถ `DROP TABLE` หรือ `TRUNCATE` ได้** (ทดสอบยืนยันด้วย SQLSTATE `42501`) |
| `coe_backup_reader` | **`SELECT` เท่านั้น** บน 10 ตาราง (`default_transaction_read_only = on`) | รันโดย Backup Job — อ่านสร้าง snapshot ได้อย่างเดียว ไม่สามารถแก้หรือลบข้อมูลเกม |
| `coe_migrator` | `USAGE, CREATE` + Table Owner | ใช้เฉพาะตอน Deploy Migration เท่านั้น ไม่ใส่ใน Pod Runtime |

### 2.3 คำสั่งตั้งค่า GCP IAM บน Project `1coe-security` (ฟรี 0 USD — รันใน Cloud Shell หลังทีมประชุมยืนยัน)

```bash
# ตั้ง Project (เปลี่ยนได้ตามมติทีม) และเช็กบัญชีให้ตรงก่อนทุกครั้ง
export PROJECT_ID="1coe-security"
export REGION="asia-southeast1"
export BACKUP_BUCKET="${PROJECT_ID}-db-backups"

gcloud auth list
gcloud config set project "${PROJECT_ID}"
gcloud config list

# 1) สร้าง 3 Runtime/Backup Service Accounts (0 USD)
gcloud iam service-accounts create sa-coe-proxy-runtime \
  --project="${PROJECT_ID}" \
  --display-name="1CoE Nginx Security Proxy Runtime"
gcloud iam service-accounts create sa-coe-api-runtime \
  --project="${PROJECT_ID}" \
  --display-name="1CoE Tech Empire API Runtime"
gcloud iam service-accounts create sa-coe-db-backup \
  --project="${PROJECT_ID}" \
  --display-name="1CoE DB Backup Write-Only"

# 2) ผูกสิทธิ์ Least Privilege ให้ Proxy และ API (เฉพาะ Logging + Monitoring)
for SA in sa-coe-proxy-runtime sa-coe-api-runtime; do
  gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
    --member="serviceAccount:${SA}@${PROJECT_ID}.iam.gserviceaccount.com" \
    --role="roles/logging.logWriter"
  gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
    --member="serviceAccount:${SA}@${PROJECT_ID}.iam.gserviceaccount.com" \
    --role="roles/monitoring.metricWriter"
done

# 3) ผูก sa-coe-proxy-runtime เข้ากับ Cloud Run service coe-security-proxy ที่มีอยู่แล้ว
gcloud run services update coe-security-proxy \
  --project="${PROJECT_ID}" \
  --region="${REGION}" \
  --service-account="sa-coe-proxy-runtime@${PROJECT_ID}.iam.gserviceaccount.com"

# 4) สร้าง GCS Backup Bucket แบบเปิด Object Versioning (ป้องกันลบทับไฟล์สำรอง)
gcloud storage buckets create "gs://${BACKUP_BUCKET}" \
  --project="${PROJECT_ID}" \
  --location="${REGION}" \
  --uniform-bucket-level-access
gcloud storage buckets update "gs://${BACKUP_BUCKET}" \
  --project="${PROJECT_ID}" \
  --versioning

# 5) ให้สิทธิ์ Write-Only (objectCreator) เฉพาะบน Bucket สำรองข้อมูลให้ sa-coe-db-backup
gcloud storage buckets add-iam-policy-binding "gs://${BACKUP_BUCKET}" \
  --project="${PROJECT_ID}" \
  --member="serviceAccount:sa-coe-db-backup@${PROJECT_ID}.iam.gserviceaccount.com" \
  --role="roles/storage.objectCreator"

# 6) ตรวจสอบผลลัพธ์ (เก็บแคปหน้าจอใช้พรีเซนต์)
gcloud iam service-accounts list --project="${PROJECT_ID}"
gcloud run services describe coe-security-proxy --project="${PROJECT_ID}" --region="${REGION}" --format="value(spec.template.spec.serviceAccountName)"
gcloud storage buckets describe "gs://${BACKUP_BUCKET}" --project="${PROJECT_ID}" --format="yaml(name,location,versioning)"
```

---

## 3. Database Backup, Integrity Verification & Disaster Recovery

### 3.1 กลไกความปลอดภัยของ `db-backup.ts` & `db-backup-cli.ts`
1. **Consistent Snapshot:** ส่งออกครบทั้ง 10 ตารางตามลำดับ Foreign Key ภายใต้ `BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY` ไม่เกิดข้อมูลขาดตอนระหว่าง `rooms` ↔ `cities` ↔ `market_trades`
2. **Cryptographic Integrity (Tamper Detection):** บีบอัดด้วย `gzip` และสร้างไฟล์ `.manifest.json` เก็บค่า **SHA-256** ของทั้งไฟล์บีบอัด (`archiveSha256`) และข้อมูล JSON (`payloadSha256`) พร้อมจำนวนแถวทุกตาราง
3. **Fail-Closed Restore:** `restoreLogicalBackup()` ตรวจสอบ `SHA-256` ด้วย `timingSafeEqual` **ก่อนเปิดการเชื่อมต่อฐานข้อมูล** หากไฟล์ถูกแก้ไขแม้แต่ 1 บิตจะถูกปฏิเสธทันทีด้วย `CHECKSUM_MISMATCH` และต้องระบุ `--confirm-restore` ทุกครั้งเพื่อกันการเขียนทับโดยไม่ได้ตั้งใจ
4. **Atomic Transaction Restore:** กู้คืนครบทั้ง 10 ตารางใน `BEGIN ... COMMIT` เดียว หากตารางใดผิดพลาดจะ `ROLLBACK` ทั้งหมดไม่ทิ้งข้อมูลครึ่งๆ กลางๆ

### 3.2 คำสั่งใช้งานจริง (Backup / Verify / Restore / Upload GCS)

```bash
# 1) สำรองฐานข้อมูล (แนะนำใช้ connection string ของ role coe_backup_reader)
BACKUP_DATABASE_URL="postgresql://coe_backup_svc:...@HOST:5432/coe_game" \
  npx tsx apps/api/scripts/db-backup-cli.ts backup --out ./backups --prefix tech-empire-prod

# 2) ตรวจความถูกต้อง SHA-256 ก่อนกู้คืนหรือก่อนอัปโหลด
npx tsx apps/api/scripts/db-backup-cli.ts verify \
  --archive ./backups/tech-empire-prod.json.gz \
  --manifest ./backups/tech-empire-prod.manifest.json

# 3) อัปโหลดขึ้น GCS Backup Bucket (ใช้ sa-coe-db-backup แบบ Write-Only)
gcloud storage cp ./backups/tech-empire-prod.json.gz ./backups/tech-empire-prod.manifest.json \
  "gs://${BACKUP_BUCKET}/daily/"

# 4) กู้คืนลง schema แยกเพื่อตรวจซ้อม Disaster Recovery (ไม่กระทบข้อมูลหลัก)
BACKUP_DATABASE_URL="postgresql://coe_migrator:...@HOST:5432/coe_game" \
  npx tsx apps/api/scripts/db-backup-cli.ts restore \
  --archive ./backups/tech-empire-prod.json.gz \
  --manifest ./backups/tech-empire-prod.manifest.json \
  --schema te_dr_verify \
  --confirm-restore
```

### 3.3 เป้าหมายการกู้คืน (RPO / RTO Targets สำหรับนำเสนอ)

| รูปแบบการสำรอง | RPO (ข้อมูลสูญหายสูงสุด) | RTO (เวลากู้คืน) | วิธีทดสอบยืนยัน |
|---|---|---|---|
| **Automated Logical Backup (`db-backup-cli.ts` → GCS)** | รายวัน (หรือก่อน/หลังจบคาบเรียน) | < 2 นาที (รัน `restore` + ตรวจ row count) | ทดสอบอัตโนมัติใน `tech-empire.backup-iam.test.ts` บน PostgreSQL 16 จริงใน CI |
| **Neon Serverless Postgres PITR (ถ้าใช้ Neon)** | ระดับวินาที–นาที (History Retention) | < 5 นาที (Branch Restore) | ตรวจบน Neon Console → Branches / Restore |
| **Game-Level State Snapshot (`room_snapshots`)** | ต่อ checkpoint (สร้างห้อง / เริ่มเกม / จบเทิร์น) | < 1 วินาที (`room:resume` / Restart Timer Recovery) | ทดสอบอัตโนมัติใน `tech-empire.b002.test.ts` และ `tech-empire.multipod.test.ts` |

---

## 4. การรันทดสอบอัตโนมัติ (CI & Local)

```bash
# Unit + Tamper Detection + Safety Guards + IAM SQL Policy Audit (ไม่ต้องใช้ DB)
npx tsx --test apps/api/test/tech-empire.backup-iam.test.ts

# Full Disaster Recovery Drill + Live PostgreSQL 16 Least-Privilege Enforcement (Docker Local)
docker compose up -d postgres
TEST_DATABASE_URL=postgresql://postgres:changeme_local_only@127.0.0.1:5432/coe_game \
  npx tsx --test apps/api/test/tech-empire.backup-iam.test.ts
```

> **ความปลอดภัย:** ชุดทดสอบอ่านเฉพาะ `TEST_DATABASE_URL` สร้าง schema และ role ชั่วคราว (`te_dr_*`, `te_iam_*`) แล้วลบคืนทั้งหมดในบล็อก `finally` โดยเหลือเศษในคลัสเตอร์ **0** ทุกครั้ง
