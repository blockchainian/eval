# Benchmark Results

## `p1-dag-scheduler-hl`

| Model | Effort | Time | Source | Tests | Issues | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra | medium | 3m 22s | 457 | 514 | [0/2/2](reviews/reports/p1-dag-scheduler-hl/gpt-6.3-astra/v1) | 8.8 |
| GPT-6.2-Sol<sup>★</sup> | medium | 5m 15s | 470 | 575 | [0/1/3](reviews/reports/p1-dag-scheduler-hl/gpt-6.2-sol/v1) | 8.5 |
| Gemini-4-neon | medium | 4m 23s | 883 | 1,243 | [0/2/3](reviews/reports/p1-dag-scheduler-hl/gemini-4-neon/v1) | 5.7 |
| Opus 5.5 | high | 6m 24s | 629 | 1,840 | [1/3/3](reviews/reports/p1-dag-scheduler-hl/opus-5.5/v1) | 11.1 |

## `p2-kv-store-hl`

| Model | Effort | Time | Source | Tests | Issues | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra<sup>★</sup> | medium | 2m 23s | 335 | 541 | | |
| GPT-6.2-Sol | medium | 2m 54s | 417 | 742 | [0/0/3](reviews/reports/p2-kv-store-hl/gpt-6.2-sol/v1) | 7.2 |
| Gemini-4-neon | medium | 3m 30s | 611 | 825 | [0/0/3](reviews/reports/p2-kv-store-hl/gemini-4-neon/v1) | 4.9 |
| Opus 5.5 | high | 6m 31s | 544 | 2,805 | [0/1/2](reviews/reports/p2-kv-store-hl/opus-5.5/v1) | 5.5 |

## `p3-filter-dsl-hl`

| Model | Effort | Time | Source | Tests | Issues | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra<sup>★</sup> | medium | 1m 53s | 316 | 279 | [0/0/1](reviews/reports/p3-filter-dsl-hl/gpt-6.3-astra/v1) | 3.2 |
| GPT-6.2-Sol | medium | 2m 23s | 406 | 361 | [0/1/2](reviews/reports/p3-filter-dsl-hl/gpt-6.2-sol/v1) | 7.4 |
| Gemini-4-neon | medium | 3m 11s | 680 | 563 | [0/0/3](reviews/reports/p3-filter-dsl-hl/gemini-4-neon/v1) | 4.4 |
| Opus 5.5 | high | 4m 14s | 599 | 1,580 | [0/0/1](reviews/reports/p3-filter-dsl-hl/opus-5.5/v1) | 1.7 |

## `p4-event-ticket`

| Model | Effort | Time | Source | Tests | Issues | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra | medium | 5m 40s | 1,635 | 346 | [0/1/7](reviews/reports/p4-event-ticket/gpt-6.3-astra/v2) | 4.9 |
| GPT-6.2-Sol<sup>★</sup> | medium | 8m 1s | 1,497 | 364 | [0/1/6](reviews/reports/p4-event-ticket/gpt-6.2-sol/v2) | 4.7 |
| Gemini-4-neon | medium | 6m 53s | 2,640 | 347 | [0/5/6](reviews/reports/p4-event-ticket/gemini-4-neon/v2) | 4.2 |
| Opus 5.5 | high | 8m 58s | 1,845 | 450 | [0/5/4](reviews/reports/p4-event-ticket/opus-5.5/v2) | 4.9 |

## `p4-event-ticket-visual`

| Model | Effort | Time | Source | Tests | Issues | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra<sup>★</sup> | medium | 5m 19s | 1,254 | 265 | [0/3/2](reviews/reports/p4-event-ticket-visual/gpt-6.3-astra/v2) | 4.0 |
| GPT-6.2-Sol | medium | 9m 59s | 1,232 | 275 | [0/3/6](reviews/reports/p4-event-ticket-visual/gpt-6.2-sol/v2) | 7.3 |
| Gemini-4-neon | medium | 9m 37s | 2,440 | 303 | [0/10/4](reviews/reports/p4-event-ticket-visual/gemini-4-neon/v2) | 5.7 |
| Opus 5.5 | high | 10m 1s | 1,786 | 411 | [0/5/4](reviews/reports/p4-event-ticket-visual/opus-5.5/v2) | 5.0 |

## Reviewers

| Reviewer | Time (avg) | Real | Edge Case | False Positive | Inflated |
| --- | ---: | ---: | ---: | ---: | ---: |
| Astra<sup>★</sup> | 50s | 52 (83.9%) | 9 (14.5%) | 1 (1.6%) | 4 (6.5%) |
| Fable | 2m 50s | 67 (84.8%) | 7 (8.9%) | 5 (6.3%) | 4 (5.1%) |
