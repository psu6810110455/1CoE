# Tech Empire | Local performance

Each bar is relative to the highest value in its column. Compare only the same setup. Readiness timeouts are reported separately in the README.

| Run | Runtime | Players × turns | P95 ms ↓ | ACK/s ↑ | Action errors | Finished |
| --- | --- | --- | --- | --- | --- | --- |
| Before | loopback | 10 × 3 | 82.24 ▰ | 101.07 ▰▰▰▰▰▰▰▰▰▰▰ | 0/40 | 10/10 |
| Before | loopback | 20 × 3 | 138.42 ▰ | 114.07 ▰▰▰▰▰▰▰▰▰▰▰▰ | 0/80 | 20/20 |
| Before | loopback | 40 × 3 | 634.28 ▰▰▰▰▰▰ | 58.65 ▰▰▰▰▰▰ | 0/160 | 40/40 |
| Before | docker-desktop | 20 × 30 | 878 ▰▰▰▰▰▰▰▰▰ | 22.31 ▰▰ | 0/620 | 20/20 |
| Before | docker-desktop | 20 × 90 | 1209.91 ▰▰▰▰▰▰▰▰▰▰▰▰ | 16.19 ▰▰ | 0/1820 | 20/20 |
| Before | service-500m | 20 × 30 | 1000.71 ▰▰▰▰▰▰▰▰▰▰ | 18.99 ▰▰ | 0/620 | 20/20 |
| Before | service-1cpu | 20 × 30 | 565.91 ▰▰▰▰▰▰ | 32.56 ▰▰▰ | 0/620 | 20/20 |
| Before | service-stagger | 20 × 30 | 70.55 ▰ | 23.45 ▰▰ | 0/620 | 20/20 |
