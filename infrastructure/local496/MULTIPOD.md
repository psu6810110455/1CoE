# C-004 · Local cross-pod verification

Tested with API ccd667a (#16) and web 6c3cdef (#15). Requires the Redis backend in #16. Run from the integrated repository root with PowerShell 7, Node 22+, Docker Desktop Linux Kubernetes, kubectl, and cached postgres:16-alpine and redis:7-alpine images. Keep loopback ports 19501–19503 free.

```powershell
npm ci --ignore-scripts
npm run build
docker --context desktop-linux build -t coe-local:arena -f apps/api/Dockerfile .
./infrastructure/local496/test-multipod.ps1 -Image coe-local:arena -Load
```

Omit -Load to run only the database and two-player failover checks. The script generates temporary credentials in a new coe-db-* namespace on docker-desktop, starts one API before scaling to three to avoid concurrent initial migrations, and deletes that namespace on exit. No production URLs are required. On forced interruption inspect the namespace before cleanup.

Each endpoint must report both databases connected. Host connects to A, guest to B. After START_GAME the test requests deletion of A with one second of grace, reconnects the host to C and checks turn 2 after the deadline. Both clients must receive MATCH_FINISHED, retain their own cities, and agree on scores and awards. The test verifies recovery with clients reconnecting. It does not isolate recovery without clients or guarantee that a deadline resolved only once internally.

Load uses three explicit port-forwards and assigns each player to a fixed Pod by index modulo 3 for both HTTP and WebSocket. This tests shared storage and delivery across Pods, not a Kubernetes Service routing policy or HPA. Each size runs three turns with simultaneous actions. The load client waits 15 s and separately counts successful responses taking at least the browser default 8 s. The memory-only benchmark uses different conditions.

CI provides TEST_REDIS_URL and TEST_DATABASE_URL to backend tests. The Kubernetes exercise remains manual and local.

## Measurements on Docker Desktop

| Players | ACK per run | First P95 ms | Repeat P95 ms | Repeat max ms | Repeat ACK ≥8s |
|---|---:|---:|---:|---:|---:|
| 10 | 40 | 1182.68 | 693.77 | 789.77 | 0 |
| 20 | 80 | 1648.24 | 1673.25 | 1899.33 | 0 |
| 40 | 160 | 10597.68 | 5690.52 | 7259.80 | 0 |

All 560 ACKs succeeded within the 15 s test budget. All players received final results. The first 40-player run peaked at 12345.27 ms and overlapped local checks. The repeat isolated the load from those checks. The first run did not count ACKs over 8 s. This is insufficient evidence for an 8 s guarantee. Profile PostgreSQL lock waits and queries per action before assigning a cause.
