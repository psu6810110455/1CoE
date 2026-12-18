# GCP Pre-Deployment Checklist (`asia-southeast3` — Bangkok)

Replace `YOUR_PROJECT_ID` and `https://YOUR_PROJECT_ID.web.app` with your real values before running.

## 1. Set Project & Enable Required APIs

```bash
gcloud config set project YOUR_PROJECT_ID
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  firestore.googleapis.com
```

## 2. Create Artifact Registry & Cleanup Policy (Keep under 0.5 GB Free Tier)

```bash
gcloud artifacts repositories create coe-repo \
  --repository-format=docker \
  --location=asia-southeast3 \
  --description="CoE Life Sim container images"

cat <<'EOF' > cleanup-policy.json
[
  {
    "name": "keep-latest-2",
    "action": { "type": "Keep" },
    "mostRecentVersions": { "keepCount": 2 }
  },
  {
    "name": "delete-old",
    "action": { "type": "Delete" },
    "condition": { "olderThan": "86400s" }
  }
]
EOF

gcloud artifacts repositories set-cleanup-policies coe-repo \
  --location=asia-southeast3 \
  --policy=cleanup-policy.json
rm cleanup-policy.json
```

## 3. Create Firestore Native Database (`asia-southeast3`)

```bash
gcloud firestore databases create \
  --location=asia-southeast3 \
  --type=firestore-native
```

## 4. Build & Deploy API to Cloud Run (Scale-to-Zero)

```bash
gcloud builds submit apps/api \
  --tag asia-southeast3-docker.pkg.dev/YOUR_PROJECT_ID/coe-repo/coe-life-api:latest

gcloud run deploy coe-life-api \
  --image asia-southeast3-docker.pkg.dev/YOUR_PROJECT_ID/coe-repo/coe-life-api:latest \
  --region asia-southeast3 \
  --platform managed \
  --allow-unauthenticated \
  --ingress all \
  --min-instances 0 \
  --max-instances 2 \
  --memory 256Mi \
  --cpu 1 \
  --set-env-vars "NODE_ENV=production,STORAGE_MODE=firestore,GCP_PROJECT_ID=YOUR_PROJECT_ID,ALLOWED_ORIGIN=https://YOUR_PROJECT_ID.web.app"
```

## 5. Set Billing Budget Alert (Recommended: ฿100 / $3)

- Open **Google Cloud Console → Billing → Budgets & alerts → Create Budget**
- Set target amount (e.g., `$3` or `฿100`) with email alerts at `50%`, `90%`, and `100%`.

## 6. Build Web & Deploy Firebase Hosting

Update `.firebaserc` with your `YOUR_PROJECT_ID`, then run:

```bash
npm run build -w @1coe/shared
npm run build -w @1coe/web
firebase deploy --only hosting
```
