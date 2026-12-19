# Benchmark Results

## `p1-dag-scheduler-hl`

| Model | Effort | Time | Source | Tests | Issues | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra<sup>★</sup> | medium | 2m 47s | 361 | 410 | [0/0/3](reviews/reports/p1-dag-scheduler-hl/gpt-6.3-astra/v2) | 8.3 |
| GPT-6.2-Sol | medium | 5m 44s | 407 | 434 | [0/0/3](reviews/reports/p1-dag-scheduler-hl/gpt-6.2-sol/v2) | 7.4 |
| Gemini-4-neon | medium | 7m 2s | 918 | 2,047 | [0/1/6](reviews/reports/p1-dag-scheduler-hl/gemini-4-neon/v2) | 7.6 |
| Opus 5.5 | high | 6m 19s | 475 | 1,419 | [0/1/5](reviews/reports/p1-dag-scheduler-hl/opus-5.5/v2) | 12.6 |

## `p2-kv-store-hl`

| Model | Effort | Time | Source | Tests | Issues | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra | medium | 2m 14s | 264 | 361 | [1/0/1](reviews/reports/p2-kv-store-hl/gpt-6.3-astra/v2) | 7.6 |
| GPT-6.2-Sol<sup>★</sup> | medium | 3m 18s | 393 | 560 | [0/0/2](reviews/reports/p2-kv-store-hl/gpt-6.2-sol/v2) | 5.1 |
| Gemini-4-neon | medium | 3m 22s | 437 | 681 | [0/1/3](reviews/reports/p2-kv-store-hl/gemini-4-neon/v2) | 9.2 |
| Opus 5.5 | high | 3m 35s | 318 | 871 | [0/1/2](reviews/reports/p2-kv-store-hl/opus-5.5/v2) | 9.4 |

## `p3-filter-dsl-hl`

| Model | Effort | Time | Source | Tests | Issues | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra | medium | 1m 43s | 238 | 202 | [0/0/2](reviews/reports/p3-filter-dsl-hl/gpt-6.3-astra/v2) | 8.4 |
| GPT-6.2-Sol<sup>★</sup> | medium | 2m 44s | 290 | 347 | [0/0/1](reviews/reports/p3-filter-dsl-hl/gpt-6.2-sol/v2) | 3.4 |
| Gemini-4-neon | medium | 3m 28s | 473 | 477 | [0/0/4](reviews/reports/p3-filter-dsl-hl/gemini-4-neon/v2) | 8.5 |
| Opus 5.5 | high | 3m 57s | 403 | 774 | [0/0/2](reviews/reports/p3-filter-dsl-hl/opus-5.5/v2) | 5.0 |

## `p4-event-ticket`

| Model | Effort | Time | Source | Tests | Issues | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra<sup>★</sup> | medium | 4m 32s | 1,092 | 245 | [0/0/3](reviews/reports/p4-event-ticket/gpt-6.3-astra/v3) | 2.7 |
| GPT-6.2-Sol | medium | 7m 23s | 1,587 | 307 | [0/1/5](reviews/reports/p4-event-ticket/gpt-6.2-sol/v3) | 3.8 |
| Gemini-4-neon | medium | 6m 28s | 2,251 | 331 | [0/3/13](reviews/reports/p4-event-ticket/gemini-4-neon/v3) | 7.1 |
| Opus 5.5 | high | 8m 3s | 1,774 | 383 | [0/2/7](reviews/reports/p4-event-ticket/opus-5.5/v3) | 5.1 |

## `p4-event-ticket-visual`

| Model | Effort | Time | Source | Tests | Issues | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra<sup>★</sup> | medium | 4m 54s | 1,131 | 251 | [0/0/2](reviews/reports/p4-event-ticket-visual/gpt-6.3-astra/v3) | 1.8 |
| GPT-6.2-Sol | medium | 9m 23s | 1,195 | 301 | [0/1/7](reviews/reports/p4-event-ticket-visual/gpt-6.2-sol/v3) | 6.7 |
| Gemini-4-neon | medium | 9m 18s | 2,199 | 328 | [0/6/8](reviews/reports/p4-event-ticket-visual/gemini-4-neon/v3) | 6.4 |
| Opus 5.5 | high | 15m 24s | 1,518 | 281 | [0/2/3](reviews/reports/p4-event-ticket-visual/opus-5.5/v3) | 3.3 |

## Reviewers

| Reviewer | Time (avg) | Real | Edge Case | False Positive | Inflated |
| --- | ---: | ---: | ---: | ---: | ---: |
| Astra | 59s | 54 (78.3%) | 14 (20.3%) | 1 (1.4%) | 22 (31.9%) |
| Fable<sup>★</sup> | 3m 14s | 58 (85.3%) | 10 (14.7%) | 0 (0.0%) | 2 (2.9%) |
