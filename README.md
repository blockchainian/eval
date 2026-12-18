# Benchmark Results

## `p1-dag-scheduler-hl`

| Version | Model | Effort | Time | Source | Tests | Neon (H/M/L) | Fable (H/M/L) | Opus (H/M/L) | Astra (H/M/L) | Sol (H/M/L) |
| --- | --- | --- | ---: | ---: | ---: | --- | --- | --- | --- | --- |
| v2 | **GPT-6.3-Astra** | **medium** | **3m 22s** | **457** | 514 | [0/0/2](reviews/reports/p1-dag-scheduler-hl/gpt-6.3-astra/v2/neon.md) | [0/1/2](reviews/reports/p1-dag-scheduler-hl/gpt-6.3-astra/v2/fable.md) | [0/0/**2**](reviews/reports/p1-dag-scheduler-hl/gpt-6.3-astra/v2/opus.md) | [**3**/0/0](reviews/reports/p1-dag-scheduler-hl/gpt-6.3-astra/v2/astra.md) | [**5**/0/**1**](reviews/reports/p1-dag-scheduler-hl/gpt-6.3-astra/v2/sol.md) |
| v3 | GPT-6.2-Sol | medium | 5m 45s | 537 | 625 | | [0/0/**2**](reviews/reports/p1-dag-scheduler-hl/gpt-6.2-sol/v3/fable.md) | [0/0/**2**](reviews/reports/p1-dag-scheduler-hl/gpt-6.2-sol/v3/opus.md) | [3/0/2](reviews/reports/p1-dag-scheduler-hl/gpt-6.2-sol/v3/astra.md) | [7/0/0](reviews/reports/p1-dag-scheduler-hl/gpt-6.2-sol/v3/sol.md) |
| v2 | Opus 5.5 | high | 6m 37s | 700 | 2,381 | [1/1/1](reviews/reports/p1-dag-scheduler-hl/opus-5.5/v2/neon.md) | [1/2/2](reviews/reports/p1-dag-scheduler-hl/opus-5.5/v2/fable.md) | [1/0/0](reviews/reports/p1-dag-scheduler-hl/opus-5.5/v2/opus.md) | [6/2/2](reviews/reports/p1-dag-scheduler-hl/opus-5.5/v2/astra.md) | [8/2/2](reviews/reports/p1-dag-scheduler-hl/opus-5.5/v2/sol.md) |
| v3 | Gemini-4-neon | medium | 6m 26s | 1,200 | 2,498 | [0/1/1](reviews/reports/p1-dag-scheduler-hl/gemini-4-neon/v3/neon.md) | [0/1/3](reviews/reports/p1-dag-scheduler-hl/gemini-4-neon/v3/fable.md) | [0/1/2](reviews/reports/p1-dag-scheduler-hl/gemini-4-neon/v3/opus.md) | [8/2/2](reviews/reports/p1-dag-scheduler-hl/gemini-4-neon/v3/astra.md) | [11/1/0](reviews/reports/p1-dag-scheduler-hl/gemini-4-neon/v3/sol.md) |

## `p2-kv-store-hl`

| Version | Model | Effort | Time | Source | Tests | Neon (H/M/L) | Fable (H/M/L) | Opus (H/M/L) | Astra (H/M/L) | Sol (H/M/L) |
| --- | --- | --- | ---: | ---: | ---: | --- | --- | --- | --- | --- |
| v1 | **GPT-6.3-Astra** | **medium** | **2m 44s** | **328** | 566 | | [0/0/**2**](reviews/reports/p2-kv-store-hl/gpt-6.3-astra/v1/fable.md) | [0/0/**1**](reviews/reports/p2-kv-store-hl/gpt-6.3-astra/v1/opus.md) | [0/0/**2**](reviews/reports/p2-kv-store-hl/gpt-6.3-astra/v1/astra.md) | [0/0/**1**](reviews/reports/p2-kv-store-hl/gpt-6.3-astra/v1/sol.md) |
| v3 | GPT-6.2-Sol | medium | 3m 20s | 431 | 484 | [0/1/0](reviews/reports/p2-kv-store-hl/gpt-6.2-sol/v3/neon.md) | [0/1/0](reviews/reports/p2-kv-store-hl/gpt-6.2-sol/v3/fable.md) | [0/0/**1**](reviews/reports/p2-kv-store-hl/gpt-6.2-sol/v3/opus.md) | [0/1/1](reviews/reports/p2-kv-store-hl/gpt-6.2-sol/v3/astra.md) | [0/2/0](reviews/reports/p2-kv-store-hl/gpt-6.2-sol/v3/sol.md) |
| v2 | Opus 5.5 | high | 4m 40s | 505 | 2,519 | [0/1/0](reviews/reports/p2-kv-store-hl/opus-5.5/v2/neon.md) | [0/1/1](reviews/reports/p2-kv-store-hl/opus-5.5/v2/fable.md) | [0/0/**1**](reviews/reports/p2-kv-store-hl/opus-5.5/v2/opus.md) | [0/1/2](reviews/reports/p2-kv-store-hl/opus-5.5/v2/astra.md) | [0/1/4](reviews/reports/p2-kv-store-hl/opus-5.5/v2/sol.md) |
| v3 | Gemini-4-neon | medium | 6m 28s | 674 | 1,836 | | [0/1/2](reviews/reports/p2-kv-store-hl/gemini-4-neon/v3/fable.md) | [0/0/**1**](reviews/reports/p2-kv-store-hl/gemini-4-neon/v3/opus.md) | [0/1/3](reviews/reports/p2-kv-store-hl/gemini-4-neon/v3/astra.md) | [0/3/1](reviews/reports/p2-kv-store-hl/gemini-4-neon/v3/sol.md) |

## `p3-filter-dsl-hl`

| Version | Model | Effort | Time | Source | Tests | Neon (H/M/L) | Fable (H/M/L) | Opus (H/M/L) | Astra (H/M/L) | Sol (H/M/L) |
| --- | --- | --- | ---: | ---: | ---: | --- | --- | --- | --- | --- |
| v1 | GPT-6.3-Astra | medium | **2m 43s** | **343** | 315 | | [0/0/2](reviews/reports/p3-filter-dsl-hl/gpt-6.3-astra/v1/fable.md) | [0/1/2](reviews/reports/p3-filter-dsl-hl/gpt-6.3-astra/v1/opus.md) | [1/0/1](reviews/reports/p3-filter-dsl-hl/gpt-6.3-astra/v1/astra.md) | [3/0/0](reviews/reports/p3-filter-dsl-hl/gpt-6.3-astra/v1/sol.md) |
| v3 | **GPT-6.2-Sol** | **medium** | 3m 17s | 425 | 248 | [0/0/1](reviews/reports/p3-filter-dsl-hl/gpt-6.2-sol/v3/neon.md) | [0/0/**1**](reviews/reports/p3-filter-dsl-hl/gpt-6.2-sol/v3/fable.md) | [0/0/**1**](reviews/reports/p3-filter-dsl-hl/gpt-6.2-sol/v3/opus.md) | [0/0/**1**](reviews/reports/p3-filter-dsl-hl/gpt-6.2-sol/v3/astra.md) | [**1**/0/0](reviews/reports/p3-filter-dsl-hl/gpt-6.2-sol/v3/sol.md) |
| v2 | Opus 5.5 | high | 5m 14s | 596 | 975 | [0/0/1](reviews/reports/p3-filter-dsl-hl/opus-5.5/v2/neon.md) | [0/1/4](reviews/reports/p3-filter-dsl-hl/opus-5.5/v2/fable.md) | [0/0/**1**](reviews/reports/p3-filter-dsl-hl/opus-5.5/v2/opus.md) | [3/0/1](reviews/reports/p3-filter-dsl-hl/opus-5.5/v2/astra.md) | [5/0/0](reviews/reports/p3-filter-dsl-hl/opus-5.5/v2/sol.md) |
| v3 | Gemini-4-neon | medium | 4m 48s | 712 | 1,002 | | [0/1/2](reviews/reports/p3-filter-dsl-hl/gemini-4-neon/v3/fable.md) | [0/0/2](reviews/reports/p3-filter-dsl-hl/gemini-4-neon/v3/opus.md) | [3/0/1](reviews/reports/p3-filter-dsl-hl/gemini-4-neon/v3/astra.md) | [4/0/1](reviews/reports/p3-filter-dsl-hl/gemini-4-neon/v3/sol.md) |

## `p4-event-ticket`

| Version | Model | Effort | Time | Source | Tests | Neon (H/M/L) | Fable (H/M/L) | Opus (H/M/L) | Astra (H/M/L) | Sol (H/M/L) |
| --- | --- | --- | ---: | ---: | ---: | --- | --- | --- | --- | --- |
| v2 | GPT-6.3-Astra | medium | **5m 6s** | **1,413** | | [0/2/5](reviews/reports/p4-event-ticket/gpt-6.3-astra/v2/neon.md) | [0/1/8](reviews/reports/p4-event-ticket/gpt-6.3-astra/v2/fable.md) | [0/0/5](reviews/reports/p4-event-ticket/gpt-6.3-astra/v2/opus.md) | [2/3/1](reviews/reports/p4-event-ticket/gpt-6.3-astra/v2/astra.md) | [**2/2/3**](reviews/reports/p4-event-ticket/gpt-6.3-astra/v2/sol.md) |
| v2 | GPT-6.2-Sol | medium | 7m 13s | 1,943 | | [0/0/**3**](reviews/reports/p4-event-ticket/gpt-6.2-sol/v2/neon.md) | [0/0/**6**](reviews/reports/p4-event-ticket/gpt-6.2-sol/v2/fable.md) | [0/1/5](reviews/reports/p4-event-ticket/gpt-6.2-sol/v2/opus.md) | [1/2/2](reviews/reports/p4-event-ticket/gpt-6.2-sol/v2/astra.md) | [3/2/2](reviews/reports/p4-event-ticket/gpt-6.2-sol/v2/sol.md) |
| v2 | **Opus 5.5** | **high** | 8m 46s | 1,843 | | [0/0/4](reviews/reports/p4-event-ticket/opus-5.5/v2/neon.md) | [0/0/**6**](reviews/reports/p4-event-ticket/opus-5.5/v2/fable.md) | [0/0/**4**](reviews/reports/p4-event-ticket/opus-5.5/v2/opus.md) | [0/**3/2**](reviews/reports/p4-event-ticket/opus-5.5/v2/astra.md) | [4/2/2](reviews/reports/p4-event-ticket/opus-5.5/v2/sol.md) |
| v2 | Gemini-4-neon | medium | 6m 4s | 2,673 | | [0/2/5](reviews/reports/p4-event-ticket/gemini-4-neon/v2/neon.md) | [0/4/4](reviews/reports/p4-event-ticket/gemini-4-neon/v2/fable.md) | [0/3/3](reviews/reports/p4-event-ticket/gemini-4-neon/v2/opus.md) | [1/6/4](reviews/reports/p4-event-ticket/gemini-4-neon/v2/astra.md) | [3/8/2](reviews/reports/p4-event-ticket/gemini-4-neon/v2/sol.md) |

## `p4-event-ticket-visual`

| Version | Model | Effort | Time | Source | Tests | Neon (H/M/L) | Fable (H/M/L) | Opus (H/M/L) | Astra (H/M/L) | Sol (H/M/L) |
| --- | --- | --- | ---: | ---: | ---: | --- | --- | --- | --- | --- |
| v1 | **GPT-6.3-Astra** | **medium** | **6m 56s** | **1,343** | | [0/3/1](reviews/reports/p4-event-ticket-visual/gpt-6.3-astra/v1/neon.md) | [0/2/5](reviews/reports/p4-event-ticket-visual/gpt-6.3-astra/v1/fable.md) | [0/0/4](reviews/reports/p4-event-ticket-visual/gpt-6.3-astra/v1/opus.md) | [0/**3/2**](reviews/reports/p4-event-ticket-visual/gpt-6.3-astra/v1/astra.md) | [**1/4/2**](reviews/reports/p4-event-ticket-visual/gpt-6.3-astra/v1/sol.md) |
| v1 | GPT-6.2-Sol | medium | ~12m | 1,492 | | [0/2/1](reviews/reports/p4-event-ticket-visual/gpt-6.2-sol/v1/neon.md) | [0/**1/4**](reviews/reports/p4-event-ticket-visual/gpt-6.2-sol/v1/fable.md) | [0/0/**3**](reviews/reports/p4-event-ticket-visual/gpt-6.2-sol/v1/opus.md) | [1/4/3](reviews/reports/p4-event-ticket-visual/gpt-6.2-sol/v1/astra.md) | [2/4/1](reviews/reports/p4-event-ticket-visual/gpt-6.2-sol/v1/sol.md) |
| v1 | Opus 5.5 | high | 16m 22s | 1,907 | | [0/0/**3**](reviews/reports/p4-event-ticket-visual/opus-5.5/v1/neon.md) | [0/**1/4**](reviews/reports/p4-event-ticket-visual/opus-5.5/v1/fable.md) | [0/0/**3**](reviews/reports/p4-event-ticket-visual/opus-5.5/v1/opus.md) | [2/3/3](reviews/reports/p4-event-ticket-visual/opus-5.5/v1/astra.md) | [2/2/2](reviews/reports/p4-event-ticket-visual/opus-5.5/v1/sol.md) |
| v1 | Gemini-4-neon | medium | 10m 57s | 2,557 | | [0/3/4](reviews/reports/p4-event-ticket-visual/gemini-4-neon/v1/neon.md) | [0/3/7](reviews/reports/p4-event-ticket-visual/gemini-4-neon/v1/fable.md) | [0/2/4](reviews/reports/p4-event-ticket-visual/gemini-4-neon/v1/opus.md) | [3/8/3](reviews/reports/p4-event-ticket-visual/gemini-4-neon/v1/astra.md) | [3/9/1](reviews/reports/p4-event-ticket-visual/gemini-4-neon/v1/sol.md) |

## Meta

| Reviewer | Total | Real (TP-Real) | Edge (TP-Edge) | False Positive | Inflated | Split | High | True High |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Neon | 49 | 49 (100.0%) | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 0 | 1 | 1 / 1 (100.0%) |
| Fable | 89 | 80 (89.9%) | 4 (4.5%) | 5 (5.6%) | 0 (0.0%) | 0 | 1 | 1 / 1 (100.0%) |
| Opus | 56 | 49 (87.5%) | 2 (3.6%) | 5 (8.9%) | 0 (0.0%) | 0 | 1 | 1 / 1 (100.0%) |
| Astra | 114 | 89 (78.1%) | 22 (19.3%) | 3 (2.6%) | 30 (26.3%) | 4 | 37 | 4 / 37 (10.8%) |
| Sol | 131 | 87 (66.4%) | 32 (24.4%) | 12 (9.2%) | 50 (38.2%) | 1 | 64 | 5 / 64 (7.8%) |
| Total | 439 | 354 | 60 | 25 | 80 | 5 | 104 | 12 / 104 |
