# Benchmark Results

## `p1-dag-scheduler-hl`

| Version | Model | Effort | Time | LoC | Fable (H/M/L) | Sol (P1/P2) |
| --- | --- | --- | ---: | ---: | --- | --- |
| v3 | **GPT-6.2-Sol** | **medium** | 5m 45s | 537 | 0/0/**2** | **2/2** |
| v1 | GPT-6.3-Astra | medium | **4m 36s** | **519** | 0/1/3 | 10/3 |
| v3 | Gemini-4-neon | medium | 6m 26s | 1,200 | 1/1/2 | 2/6 |
| v2 | Opus 5.5 | high | 6m 37s | 700 | 1/1/3 | 3/7 |

## `p2-kv-store-hl`

| Version | Model | Effort | Time | LoC | Fable (H/M/L) | Sol (P1/P2) |
| --- | --- | --- | ---: | ---: | --- | --- |
| v3 | GPT-6.2-Sol | medium | 3m 20s | 431 | | 0/2 |
| v1 | **GPT-6.3-Astra** | **medium** | **2m 44s** | **328** | | |
| v3 | Gemini-4-neon | medium | 6m 28s | 808 | | 0/1 |
| v2 | Opus 5.5 | high | 4m 40s | 505 | | 0/2 |

## `p3-filter-dsl-hl`

| Version | Model | Effort | Time | LoC | Fable (H/M/L) | Sol (P1/P2) |
| --- | --- | --- | ---: | ---: | --- | --- |
| v3 | **GPT-6.2-Sol** | **medium** | 3m 17s | 425 | | 0/**3** |
| v1 | GPT-6.3-Astra | medium | **2m 43s** | **343** | 0/0/2 | 5/3 |
| v3 | Gemini-4-neon | medium | 4m 48s | 712 | 0/1/2 | 0/4 |
| v2 | Opus 5.5 | high | 5m 14s | 596 | 0/1/2 | 0/4 |

## `p4-event-ticket`

| Version | Model | Effort | Time | LoC | Fable (H/M/L) | Sol (P1/P2) |
| --- | --- | --- | ---: | ---: | --- | --- |
| v2 | GPT-6.2-Astra | low | **3m 16s** | **1,304** | 0/7/4 | 0/12 |
| v2 | GPT-6.3-Astra | medium | 5m 6s | 1,413 | 0/6/4 | 0/9 |
| v2 | Gemini-4-neon<sup>1</sup> | medium | 6m 4s | 2,673 | 0/5/8 | 0/14 |
| v2 | **GPT-6.2-Sol** | **medium** | 7m 13s | 1,943 | 0/**4/3** | 0/**6** |
| v2 | Opus 5.5 | high | 8m 46s | 1,843 | 0/6/4 | 0/11 |

## `p4-event-ticket-visual`

| Version | Model | Effort | Time | LoC | Fable (H/M/L) | Sol (P1/P2) |
| --- | --- | --- | ---: | ---: | --- | --- |
| v1 | GPT-6.3-Astra | medium | **6m 56s** | **1,343** | 0/1/5 | 0/9 |
| v1 | Gemini-4-neon | medium | 10m 57s | 2,557 | 0/0/9 | 0/15 |
| v1 | **GPT-6.2-Sol** | **medium** | ~12m | 1,492 | 0/**1/4** | 0/**8** |
| v1 | Opus 5.5<sup>1</sup> | high | 16m 22s | 1,907 | 0/**1/4** | 0/11 |

<sup>1</sup> Best UX/visual pick.
