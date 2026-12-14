# Benchmark Results

| Task | Model | Time | LoC | Fable Bugs (H/M/L) | Sol Bugs (P1/P2) | Version |
| --- | --- | ---: | ---: | --- | --- | --- |
| `p1-dag-scheduler-hl` | GPT-6.2-Sol (medium) | 5m 45s | 537 | 2 (0/0/2) | 4 (2/2) | v3 |
| `p1-dag-scheduler-hl` | GPT-6.3-Astra (medium) | 4m 36s | 519 | 4 (0/1/3) | 13 (10/3) | v1 |
| `p1-dag-scheduler-hl` | Gemini-4-neon (medium) | 6m 26s | 1,200 | 4 (1/1/2) | 8 (2/6) | v3 |
| `p1-dag-scheduler-hl` | Opus 5.5 (high) | 6m 37s | 700 | 5 (1/1/3) | 10 (3/7) | v2 |
| `p2-kv-store-hl` | GPT-6.2-Sol (medium) | 3m 20s | 431 | 0 | 2 (0/2) | v3 |
| `p2-kv-store-hl` | GPT-6.3-Astra (medium) | 2m 44s | 328 | 0 | 0 | v1 |
| `p2-kv-store-hl` | Gemini-4-neon (medium) | 6m 28s | 808 | 0 | 1 (0/1) | v3 |
| `p2-kv-store-hl` | Opus 5.5 (high) | 4m 40s | 505 | 0 | 2 (0/2) | v2 |
| `p3-filter-dsl-hl` | GPT-6.2-Sol (medium) | 3m 17s | 425 | 0 | 3 (0/3) | v3 |
| `p3-filter-dsl-hl` | GPT-6.3-Astra (medium) | 2m 43s | 343 | 2 (0/0/2) | 8 (5/3) | v1 |
| `p3-filter-dsl-hl` | Gemini-4-neon (medium) | 4m 48s | 712 | 3 (0/1/2) | 4 (0/4) | v3 |
| `p3-filter-dsl-hl` | Opus 5.5 (high) | 5m 14s | 596 | 3 (0/1/2) | 4 (0/4) | v2 |
| `p4-event-ticket` | Gemini-4-neon (medium) | 6m 40s | 3,023 | — | — | v1 |
| `p4-event-ticket` | GPT-6.2-Sol (medium) | 7m 57s | 1,592 | — | — | v1 |
| `p4-event-ticket` | Opus 5.5 (high) | >15m | 2,524 | — | — | v1 |
| `p4-event-ticket` | GPT-6.2-Astra (low) | 3m 16s | 1,304 | — | — | v2 |
| `p4-event-ticket` | GPT-6.3-Astra (medium) | 5m 6s | 1,413 | — | — | v2 |
| `p4-event-ticket` | Gemini-4-neon (medium) | 6m 4s | 2,673 | — | — | v2 |
| `p4-event-ticket` | GPT-6.2-Sol (medium) | 7m 13s | 1,943 | — | — | v2 |
| `p4-event-ticket` | Opus 5.5 (high) | 8m 46s | 1,843 | — | — | v2 |
| `p4-event-ticket-visual` | GPT-6.3-Astra (medium) | 6m 56s | 1,343 | — | — | v1 |
| `p4-event-ticket-visual` | Gemini-4-neon (medium) | 10m 57s | 2,557 | — | — | v1 |
| `p4-event-ticket-visual` | GPT-6.2-Sol (medium) | ~12m | 1,492 | — | — | v1 |
| `p4-event-ticket-visual` | Opus 5.5 (high) | 16m 22s | 1,907 | — | — | v1 |
