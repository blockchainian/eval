# Benchmark Results

## `p1-dag-scheduler-hl`

| Model | Effort | Time | Source | Tests | Issues (H/M/L) | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra | medium | 3m 22s | 457 | 514 | [0/2/2](reviews/reports/p1-dag-scheduler-hl/gpt-6.3-astra/v1) | 8.8 |
| GPT-6.2-Sol<sup>★</sup> | medium | 5m 15s | 470 | 575 | [0/1/3](reviews/reports/p1-dag-scheduler-hl/gpt-6.2-sol/v1) | 8.5 |
| Gemini-4-neon | medium | 4m 23s | 883 | 1,243 | [0/2/3](reviews/reports/p1-dag-scheduler-hl/gemini-4-neon/v1) | 5.7 |
| Opus 5.5 | high | 6m 24s | 629 | 1,840 | [1/3/3](reviews/reports/p1-dag-scheduler-hl/opus-5.5/v1) | 11.1 |

## `p2-kv-store-hl`

| Model | Effort | Time | Source | Tests | Issues (H/M/L) | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra<sup>★</sup> | medium | 2m 23s | 335 | 541 | | |
| GPT-6.2-Sol | medium | 2m 54s | 417 | 742 | [0/0/3](reviews/reports/p2-kv-store-hl/gpt-6.2-sol/v1) | 7.2 |
| Gemini-4-neon | medium | 3m 30s | 611 | 825 | [0/0/3](reviews/reports/p2-kv-store-hl/gemini-4-neon/v1) | 4.9 |
| Opus 5.5 | high | 6m 31s | 544 | 2,805 | [0/1/2](reviews/reports/p2-kv-store-hl/opus-5.5/v1) | 5.5 |

## `p3-filter-dsl-hl`

| Model | Effort | Time | Source | Tests | Issues (H/M/L) | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra<sup>★</sup> | medium | 1m 53s | 316 | 279 | [0/0/1](reviews/reports/p3-filter-dsl-hl/gpt-6.3-astra/v1) | 3.2 |
| GPT-6.2-Sol | medium | 2m 23s | 406 | 361 | [0/1/2](reviews/reports/p3-filter-dsl-hl/gpt-6.2-sol/v1) | 7.4 |
| Gemini-4-neon | medium | 3m 11s | 680 | 563 | [0/0/3](reviews/reports/p3-filter-dsl-hl/gemini-4-neon/v1) | 4.4 |
| Opus 5.5 | high | 4m 14s | 599 | 1,580 | [0/0/1](reviews/reports/p3-filter-dsl-hl/opus-5.5/v1) | 1.7 |

## `p4-event-ticket`

| Model | Effort | Time | Source | Tests | Issues (H/M/L) | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra<sup>★</sup> | medium | 6m 33s | 1,188 | | [0/2/4](reviews/reports/p4-event-ticket/gpt-6.3-astra/v1) | 5.1 |
| GPT-6.2-Sol | medium | 5m 25s | 2,250 | | [0/4/8](reviews/reports/p4-event-ticket/gpt-6.2-sol/v1) | 5.3 |
| Gemini-4-neon | medium | 6m 31s | 2,814 | | [0/6/6](reviews/reports/p4-event-ticket/gemini-4-neon/v1) | 4.3 |
| Opus 5.5 | high | 7m 54s | 1,894 | | [0/5/3](reviews/reports/p4-event-ticket/opus-5.5/v1) | 4.2 |

## `p4-event-ticket-visual`

| Model | Effort | Time | Source | Tests | Issues (H/M/L) | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra | medium | 5m 57s | 1,285 | | [0/3/5](reviews/reports/p4-event-ticket-visual/gpt-6.3-astra/v1) | 6.2 |
| GPT-6.2-Sol<sup>★</sup> | medium | 6m 39s | 1,789 | | [0/2/5](reviews/reports/p4-event-ticket-visual/gpt-6.2-sol/v1) | 3.9 |
| Gemini-4-neon | medium | 7m 43s | 2,504 | | [0/7/5](reviews/reports/p4-event-ticket-visual/gemini-4-neon/v1) | 4.8 |
| Opus 5.5 | high | 10m 58s | 1,857 | | [0/6/3](reviews/reports/p4-event-ticket-visual/opus-5.5/v1) | 4.8 |

## Reviewers

| Reviewer | Time (avg) | Real | Edge Case | False Positive | Inflated |
| --- | ---: | ---: | ---: | ---: | ---: |
| Astra<sup>★</sup> | 49s | 48 (85.7%) | 7 (12.5%) | 1 (1.8%) | 2 (3.6%) |
| Fable | 3m 2s | 75 (83.3%) | 10 (11.1%) | 5 (5.6%) | 2 (2.2%) |
