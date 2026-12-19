# Benchmark Results

## `p1-dag-scheduler-hl`

| Version | Model | Effort | Time | Source | Tests | Fable (H/M/L) | Astra (H/M/L) | Sol (H/M/L) |
| --- | --- | --- | ---: | ---: | ---: | --- | --- | --- |
| v1 | GPT-6.3-Astra | medium | **3m 22s** | **457** | 514 | [0/1/3](reviews/reports/p1-dag-scheduler-hl/gpt-6.3-astra/v1/fable.md) | [0/1/**0**](reviews/reports/p1-dag-scheduler-hl/gpt-6.3-astra/v1/astra.md) | [0/2/2](reviews/reports/p1-dag-scheduler-hl/gpt-6.3-astra/v1/sol.md) |
| v1 | **GPT-6.2-Sol** | **medium** | 5m 15s | 470 | 575 | [0/**0**/3](reviews/reports/p1-dag-scheduler-hl/gpt-6.2-sol/v1/fable.md) | [0/1/1](reviews/reports/p1-dag-scheduler-hl/gpt-6.2-sol/v1/astra.md) | [0/**1/1**](reviews/reports/p1-dag-scheduler-hl/gpt-6.2-sol/v1/sol.md) |
| v1 | Opus 5.5 | high | 6m 24s | 629 | 1,840 | [0/**0**/3](reviews/reports/p1-dag-scheduler-hl/opus-5.5/v1/fable.md) | [1/3/1](reviews/reports/p1-dag-scheduler-hl/opus-5.5/v1/astra.md) | [1/3/3](reviews/reports/p1-dag-scheduler-hl/opus-5.5/v1/sol.md) |
| v1 | Gemini-4-neon | medium | 4m 23s | 883 | 1,243 | [0/1/3](reviews/reports/p1-dag-scheduler-hl/gemini-4-neon/v1/fable.md) | [0/1/1](reviews/reports/p1-dag-scheduler-hl/gemini-4-neon/v1/astra.md) | [0/4/2](reviews/reports/p1-dag-scheduler-hl/gemini-4-neon/v1/sol.md) |

## `p2-kv-store-hl`

| Version | Model | Effort | Time | Source | Tests | Fable (H/M/L) | Astra (H/M/L) | Sol (H/M/L) |
| --- | --- | --- | ---: | ---: | ---: | --- | --- | --- |
| v1 | **GPT-6.3-Astra** | **medium** | **2m 23s** | **335** | 541 | | | [0/0/**1**](reviews/reports/p2-kv-store-hl/gpt-6.3-astra/v1/sol.md) |
| v1 | GPT-6.2-Sol | medium | 2m 54s | 417 | 742 | [0/0/3](reviews/reports/p2-kv-store-hl/gpt-6.2-sol/v1/fable.md) | | [0/1/1](reviews/reports/p2-kv-store-hl/gpt-6.2-sol/v1/sol.md) |
| v1 | Opus 5.5 | high | 6m 31s | 544 | 2,805 | [0/0/2](reviews/reports/p2-kv-store-hl/opus-5.5/v1/fable.md) | [0/1/1](reviews/reports/p2-kv-store-hl/opus-5.5/v1/astra.md) | [0/2/0](reviews/reports/p2-kv-store-hl/opus-5.5/v1/sol.md) |
| v1 | Gemini-4-neon | medium | 3m 30s | 611 | 825 | [0/0/3](reviews/reports/p2-kv-store-hl/gemini-4-neon/v1/fable.md) | [0/0/2](reviews/reports/p2-kv-store-hl/gemini-4-neon/v1/astra.md) | [0/1/1](reviews/reports/p2-kv-store-hl/gemini-4-neon/v1/sol.md) |

## `p3-filter-dsl-hl`

| Version | Model | Effort | Time | Source | Tests | Fable (H/M/L) | Astra (H/M/L) | Sol (H/M/L) |
| --- | --- | --- | ---: | ---: | ---: | --- | --- | --- |
| v1 | **GPT-6.3-Astra** | **medium** | **1m 53s** | **316** | 279 | [0/0/**1**](reviews/reports/p3-filter-dsl-hl/gpt-6.3-astra/v1/fable.md) | | [0/0/**2**](reviews/reports/p3-filter-dsl-hl/gpt-6.3-astra/v1/sol.md) |
| v1 | GPT-6.2-Sol | medium | 2m 23s | 406 | 361 | [0/0/2](reviews/reports/p3-filter-dsl-hl/gpt-6.2-sol/v1/fable.md) | [0/1/0](reviews/reports/p3-filter-dsl-hl/gpt-6.2-sol/v1/astra.md) | [0/1/1](reviews/reports/p3-filter-dsl-hl/gpt-6.2-sol/v1/sol.md) |
| v1 | Opus 5.5 | high | 4m 14s | 599 | 1,580 | [0/0/2](reviews/reports/p3-filter-dsl-hl/opus-5.5/v1/fable.md) | [0/0/1](reviews/reports/p3-filter-dsl-hl/opus-5.5/v1/astra.md) | [0/1/1](reviews/reports/p3-filter-dsl-hl/opus-5.5/v1/sol.md) |
| v1 | Gemini-4-neon | medium | 3m 11s | 680 | 563 | [0/0/4](reviews/reports/p3-filter-dsl-hl/gemini-4-neon/v1/fable.md) | | [0/1/1](reviews/reports/p3-filter-dsl-hl/gemini-4-neon/v1/sol.md) |

## `p4-event-ticket`

| Version | Model | Effort | Time | Source | Tests | Fable (H/M/L) | Astra (H/M/L) | Sol (H/M/L) |
| --- | --- | --- | ---: | ---: | ---: | --- | --- | --- |
| v1 | **GPT-6.3-Astra** | **medium** | 6m 33s | **1,188** | | [0/0/**3**](reviews/reports/p4-event-ticket/gpt-6.3-astra/v1/fable.md) | [0/**2/1**](reviews/reports/p4-event-ticket/gpt-6.3-astra/v1/astra.md) | [0/3/4](reviews/reports/p4-event-ticket/gpt-6.3-astra/v1/sol.md) |
| v1 | GPT-6.2-Sol | medium | **5m 25s** | 2,250 | | [0/0/7](reviews/reports/p4-event-ticket/gpt-6.2-sol/v1/fable.md) | [0/4/2](reviews/reports/p4-event-ticket/gpt-6.2-sol/v1/astra.md) | [0/**3/2**](reviews/reports/p4-event-ticket/gpt-6.2-sol/v1/sol.md) |
| v1 | Opus 5.5 | high | 7m 54s | 1,894 | | [0/1/4](reviews/reports/p4-event-ticket/opus-5.5/v1/fable.md) | [0/4/1](reviews/reports/p4-event-ticket/opus-5.5/v1/astra.md) | [0/4/2](reviews/reports/p4-event-ticket/opus-5.5/v1/sol.md) |
| v1 | Gemini-4-neon | medium | 6m 31s | 2,814 | | [0/1/10](reviews/reports/p4-event-ticket/gemini-4-neon/v1/fable.md) | [0/6/2](reviews/reports/p4-event-ticket/gemini-4-neon/v1/astra.md) | [0/6/6](reviews/reports/p4-event-ticket/gemini-4-neon/v1/sol.md) |

## `p4-event-ticket-visual`

| Version | Model | Effort | Time | Source | Tests | Fable (H/M/L) | Astra (H/M/L) | Sol (H/M/L) |
| --- | --- | --- | ---: | ---: | ---: | --- | --- | --- |
| v1 | GPT-6.3-Astra | medium | **5m 57s** | **1,285** | | [0/2/6](reviews/reports/p4-event-ticket-visual/gpt-6.3-astra/v1/fable.md) | [0/1/1](reviews/reports/p4-event-ticket-visual/gpt-6.3-astra/v1/astra.md) | [0/**2/1**](reviews/reports/p4-event-ticket-visual/gpt-6.3-astra/v1/sol.md) |
| v1 | **GPT-6.2-Sol** | **medium** | 6m 39s | 1,789 | | [0/**1/6**](reviews/reports/p4-event-ticket-visual/gpt-6.2-sol/v1/fable.md) | [0/**1/0**](reviews/reports/p4-event-ticket-visual/gpt-6.2-sol/v1/astra.md) | [0/**2/1**](reviews/reports/p4-event-ticket-visual/gpt-6.2-sol/v1/sol.md) |
| v1 | Opus 5.5 | high | 10m 58s | 1,857 | | [0/1/8](reviews/reports/p4-event-ticket-visual/opus-5.5/v1/fable.md) | [0/6/1](reviews/reports/p4-event-ticket-visual/opus-5.5/v1/astra.md) | [0/6/3](reviews/reports/p4-event-ticket-visual/opus-5.5/v1/sol.md) |
| v1 | Gemini-4-neon | medium | 7m 43s | 2,504 | | [0/3/6](reviews/reports/p4-event-ticket-visual/gemini-4-neon/v1/fable.md) | [0/7/1](reviews/reports/p4-event-ticket-visual/gemini-4-neon/v1/astra.md) | [0/7/3](reviews/reports/p4-event-ticket-visual/gemini-4-neon/v1/sol.md) |

## Reviewers

| Reviewer | Total | Real | Edge Case | False Positive | Inflated | True High |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Fable | 90 | 75 (83.3%) | 10 (11.1%) | 5 (5.6%) | 2 (2.2%) | |
| **Astra<sup>1</sup>** | **56** | **48 (85.7%)** | **7 (12.5%)** | **1 (1.8%)** | **2 (3.6%)** | **1 / 1 (100.0%)** |
| Sol<sup>1</sup> | 89 | 56 (62.9%) | 27 (30.3%) | 6 (6.7%) | 8 (9.0%) | 1 / 1 (100.0%) |

<sup>1</sup> `codex-manager review` with `rules`.
