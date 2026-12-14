# Benchmark Results

| Task | Version | Model | Effort | Time | LoC | Fable Bugs (H/M/L) | Sol Bugs (P1/P2) |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| `p1-dag-scheduler-hl` | v3 | **GPT-6.2-Sol** | **medium** | 5m 45s | 537 | 0/0/2 (2) | 2/2 (4) |
| `p1-dag-scheduler-hl` | v1 | GPT-6.3-Astra | medium | **4m 36s** | **519** | 0/1/3 (4) | 10/3 (13) |
| `p1-dag-scheduler-hl` | v3 | Gemini-4-neon | medium | 6m 26s | 1,200 | 1/1/2 (4) | 2/6 (8) |
| `p1-dag-scheduler-hl` | v2 | Opus 5.5 | high | 6m 37s | 700 | 1/1/3 (5) | 3/7 (10) |
| `p2-kv-store-hl` | v3 | GPT-6.2-Sol | medium | 3m 20s | 431 | | 0/2 (2) |
| `p2-kv-store-hl` | v1 | **GPT-6.3-Astra** | **medium** | **2m 44s** | **328** | | |
| `p2-kv-store-hl` | v3 | Gemini-4-neon | medium | 6m 28s | 808 | | 0/1 (1) |
| `p2-kv-store-hl` | v2 | Opus 5.5 | high | 4m 40s | 505 | | 0/2 (2) |
| `p3-filter-dsl-hl` | v3 | **GPT-6.2-Sol** | **medium** | 3m 17s | 425 | | 0/3 (3) |
| `p3-filter-dsl-hl` | v1 | GPT-6.3-Astra | medium | **2m 43s** | **343** | 0/0/2 (2) | 5/3 (8) |
| `p3-filter-dsl-hl` | v3 | Gemini-4-neon | medium | 4m 48s | 712 | 0/1/2 (3) | 0/4 (4) |
| `p3-filter-dsl-hl` | v2 | Opus 5.5 | high | 5m 14s | 596 | 0/1/2 (3) | 0/4 (4) |
| `p4-event-ticket` | v1 | Gemini-4-neon | medium | 6m 40s | 3,023 | N/A | N/A |
| `p4-event-ticket` | v1 | GPT-6.2-Sol | medium | 7m 57s | 1,592 | N/A | N/A |
| `p4-event-ticket` | v1 | Opus 5.5 | high | >15m | 2,524 | N/A | N/A |
| `p4-event-ticket` | v2 | GPT-6.2-Astra | low | **3m 16s** | **1,304** | N/A | N/A |
| `p4-event-ticket` | v2 | GPT-6.3-Astra | medium | 5m 6s | 1,413 | N/A | N/A |
| `p4-event-ticket` | v2 | **Gemini-4-neon** | **medium** | 6m 4s | 2,673 | N/A | N/A |
| `p4-event-ticket` | v2 | GPT-6.2-Sol | medium | 7m 13s | 1,943 | N/A | N/A |
| `p4-event-ticket` | v2 | Opus 5.5 | high | 8m 46s | 1,843 | N/A | N/A |
| `p4-event-ticket-visual` | v1 | GPT-6.3-Astra | medium | **6m 56s** | **1,343** | N/A | N/A |
| `p4-event-ticket-visual` | v1 | Gemini-4-neon | medium | 10m 57s | 2,557 | N/A | N/A |
| `p4-event-ticket-visual` | v1 | GPT-6.2-Sol | medium | ~12m | 1,492 | N/A | N/A |
| `p4-event-ticket-visual` | v1 | **Opus 5.5** | **high** | 16m 22s | 1,907 | N/A | N/A |
