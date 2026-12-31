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

## PostgreSQL batching comparison and integration checks

API #16 ccd667a with #17 77bf333, same three-Pod topology and three turns. Baseline uses the isolated repeat above. Times are client action acknowledgement percentiles, in milliseconds.

| Players | Baseline P95 | Batched P95 A | Batched P95 B | Max A / B | ACKs at least 8 s A / B |
|---|---:|---:|---:|---:|---:|
| 10 | 693.77 | 688.76 | 683.85 | 721.81 / 726.53 | 0 / 0 |
| 20 | 1673.25 | 400.76 | 648.86 | 598.51 / 785.72 | 0 / 0 |
| 40 | 5690.52 | 2245.99 | 1413.76 | 2557.97 / 1721.21 | 0 / 0 |

Both runs completed all games and passed the Pod deletion and recovery test. 560/560 actions succeeded. At 40 players P95 fell 60.5–75.2%. One run still exceeded 2 seconds. The 10-player results barely changed. Repeat under sustained traffic before setting an objective.

**Resource planning.** For 160 actions at 40 players, the measured load phase took 24.83 s before and 5.63 / 4.95 s after. With three API replicas at 100m CPU request each, this represents 7.45 versus 1.69 / 1.49 requested core-seconds during that phase. This excludes database, Redis, idle time and startup. CPU requests are scheduling reservations. Actual usage, node uptime and cloud bills were not measured. A fixed cluster can cost the same after this change.

**Verification.** The integrated build with web #15 cd1f589 passed. API 27/27 (including PostgreSQL 16 and Redis 7), shared 8/8, realtime 2/2 and proxy 1/1. Real PostgreSQL test counted 8 statements for SET_READY, 10 for START_GAME, 9 for intermediate END_TURN and 12 for resolving the turn.

Separate local Edge smoke test with memory storage used a host and a guest in independent browsers. Projector QR decoded to a loopback join URL. Guest joined by link, reloaded and resumed. Both sockets were closed deliberately and reconnected. Both reached final results after three turns. Score page scroll width matched viewport width at 1440 and 390 pixels. A physical phone and external routing still need verification.

**Follow-up for #16.** A failed cluster socket lookup currently returns false. The disconnect path can then set a player to reconnecting or offline even if another Pod still has a socket. Test a Redis interruption during cross-Pod reconnect and distinguish lookup failure from confirmed absence before persisting offline status.
[Architecture and FinOps](architecture-finops.md) · [Offline performance dashboard](performance-dashboard.html)
For the separate Service and autoscaling exercise, see [HPA evidence and reproduction](SERVICE-HPA.md).
