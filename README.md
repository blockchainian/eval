# Benchmark Results

<!-- Keep the original document format. DO NOT add anything else. -->

<sup>†</sup> Not current · <sup>‡</sup> 6x in parallel

## `p1-dag-scheduler`

| Model | Effort | Time | Source | Tests | Issues | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra<sup>★</sup> | medium | 2m 10s | 433 | 378 | [0/0/3](reviews/p1-dag-scheduler/gpt-6.3-astra/v1/summary.md)<sup>†</sup> | 6.6<sup>†</sup> |
| Opus 5.6 | medium | 4m 31s | 535 | 779 | [0/0/4](reviews/p1-dag-scheduler/opus-5.6/v1/summary.md)<sup>†</sup> | 7.0<sup>†</sup> |
| Sonnet 5.6 | medium | 2m 47s | 504 | 615 | [0/1/4](reviews/p1-dag-scheduler/sonnet-5.6/v1/summary.md)<sup>†</sup> | 9.8<sup>†</sup> |
| Gemini-4-neon | medium | 6m 36s | 796 | 1,039 | [1/2/1](reviews/p1-dag-scheduler/gemini-4-neon/v1/summary.md)<sup>†</sup> | 5.0<sup>†</sup> |

## `p1-dag-scheduler-hl`

| Model | Effort | Time | Source | Tests | Issues | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra<sup>★</sup> | medium | 3m 7s | 397 | 425 | [0/0/4](reviews/p1-dag-scheduler-hl/gpt-6.3-astra/v1/summary.md)<sup>†</sup> | 8.4<sup>†</sup> |
| Opus 5.6 | medium | 5m 54s | 557 | 871 | [0/1/1](reviews/p1-dag-scheduler-hl/opus-5.6/v1/summary.md)<sup>†</sup> | 3.5<sup>†</sup> |
| Sonnet 5.6 | medium | 5m 35s | 440 | 545 | [0/1/7](reviews/p1-dag-scheduler-hl/sonnet-5.6/v1/summary.md)<sup>†</sup> | 16.9<sup>†</sup> |
| Gemini-4-neon | medium | 7m 58s | 903 | 1,051 | [0/1/5](reviews/p1-dag-scheduler-hl/gemini-4-neon/v1/summary.md)<sup>†</sup> | 5.6<sup>†</sup> |

## `p2-kv-store`

| Model | Effort | Time | Source | Tests | Issues | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra | medium | 1m 52s | 300 | 360 | [0/0/2](reviews/p2-kv-store/gpt-6.3-astra/v1/summary.md)<sup>†</sup> | 6.7<sup>†</sup> |
| Opus 5.6<sup>★</sup> | medium | 2m 11s | 338 | 1,011 | [0/0/2](reviews/p2-kv-store/opus-5.6/v1/summary.md)<sup>†</sup> | 5.4<sup>†</sup> |
| Sonnet 5.6 | medium | 2m 28s | 357 | 665 | [0/0/2](reviews/p2-kv-store/sonnet-5.6/v1/summary.md)<sup>†</sup> | 5.6<sup>†</sup> |
| Gemini-4-neon | medium | 3m 28s | 481 | 1,038 | [0/0/4](reviews/p2-kv-store/gemini-4-neon/v1/summary.md)<sup>†</sup> | 8.2<sup>†</sup> |

## `p2-kv-store-hl`

| Model | Effort | Time | Source | Tests | Issues | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra | medium | 1m 56s | 296 | 383 | [0/0/2](reviews/p2-kv-store-hl/gpt-6.3-astra/v1/summary.md)<sup>†</sup> | 6.5<sup>†</sup> |
| Opus 5.6<sup>★</sup> | medium | 2m 41s | 344 | 930 | [0/0/1](reviews/p2-kv-store-hl/opus-5.6/v1/summary.md)<sup>†</sup> | 2.2<sup>†</sup> |
| Sonnet 5.6 | medium | 1m 32s | 450 | 702 | [0/0/2](reviews/p2-kv-store-hl/sonnet-5.6/v1/summary.md)<sup>†</sup> | 4.8<sup>†</sup> |
| Gemini-4-neon | medium | 4m 23s | 568 | 1,171 | [0/0/3](reviews/p2-kv-store-hl/gemini-4-neon/v1/summary.md)<sup>†</sup> | 4.8<sup>†</sup> |

## `p3-filter-dsl`

| Model | Effort | Time | Source | Tests | Issues | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra | medium | 1m 57s | 390 | 281 | [0/0/1](reviews/p3-filter-dsl/gpt-6.3-astra/v1/summary.md)<sup>†</sup> | 2.6<sup>†</sup> |
| Opus 5.6<sup>★</sup> | medium | 1m 52s | 489 | 518 | [0/0/0](reviews/p3-filter-dsl/opus-5.6/v1/summary.md)<sup>†</sup> | 0.0<sup>†</sup> |
| Sonnet 5.6 | medium | 2m 32s | 421 | 441 | [0/0/3](reviews/p3-filter-dsl/sonnet-5.6/v1/summary.md)<sup>†</sup> | 6.7<sup>†</sup> |
| Gemini-4-neon | medium | 3m 31s | 598 | 593 | [0/1/1](reviews/p3-filter-dsl/gemini-4-neon/v1/summary.md)<sup>†</sup> | 3.6<sup>†</sup> |

## `p3-filter-dsl-hl`

| Model | Effort | Time | Source | Tests | Issues | Issues / KLOC |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| GPT-6.3-Astra<sup>★</sup> | medium | 1m 37s | 262 | 214 | [0/0/2](reviews/p3-filter-dsl-hl/gpt-6.3-astra/v1/summary.md)<sup>†</sup> | 7.8<sup>†</sup> |
| Opus 5.6 | medium | 1m 54s | 389 | 511 | [0/0/2](reviews/p3-filter-dsl-hl/opus-5.6/v1/summary.md)<sup>†</sup> | 5.6<sup>†</sup> |
| Sonnet 5.6 | medium | 1m 46s | 282 | 452 | [0/0/3](reviews/p3-filter-dsl-hl/sonnet-5.6/v1/summary.md)<sup>†</sup> | 10.5<sup>†</sup> |
| Gemini-4-neon | medium | 3m 51s | 675 | 317 | [0/2/0](reviews/p3-filter-dsl-hl/gemini-4-neon/v1/summary.md)<sup>†</sup> | 3.3<sup>†</sup> |

## `p4-event-ticket`

| Model | Effort | Time | Source | Tests | Issues | Issues / KLOC | Visual |
| --- | --- | ---: | ---: | ---: | --- | ---: | --- |
| GPT-6.3-Astra<sup>★</sup> | medium | 5m 57s | 1,049 | 205 | [0/2/4](reviews/p4-event-ticket/gpt-6.3-astra/v1/summary.md)<sup>†</sup> | 5.7<sup>†</sup> | [0/2/11](reviews/p4-event-ticket/gpt-6.3-astra/v1/visual-summary.md)<sup>†</sup> |
| Opus 5.6<sup>♥</sup> | medium | 8m 37s<sup>‡</sup> | 1,862 | 387 | [0/3/6](reviews/p4-event-ticket/opus-5.6/v1/summary.md)<sup>†</sup> | 4.9<sup>†</sup> | [0/2/8](reviews/p4-event-ticket/opus-5.6/v1/visual-summary.md)<sup>†</sup> |
| Sonnet 5.6 | medium | 5m 13s<sup>‡</sup> | 1,476 | 263 | [0/6/7](reviews/p4-event-ticket/sonnet-5.6/v1/summary.md)<sup>†</sup> | 9.9<sup>†</sup> | [0/5/8](reviews/p4-event-ticket/sonnet-5.6/v1/visual-summary.md)<sup>†</sup> |
| Gemini-4-neon | medium | 12m 29s<sup>‡</sup> | 2,118 | 400 | [1/8/7](reviews/p4-event-ticket/gemini-4-neon/v1/summary.md)<sup>†</sup> | 7.6<sup>†</sup> | [0/11/5](reviews/p4-event-ticket/gemini-4-neon/v1/visual-summary.md)<sup>†</sup> |

## `p5-music-discovery`

| Model | Effort | Time | Source | Tests | Issues | Issues / KLOC | Visual |
| --- | --- | ---: | ---: | ---: | --- | ---: | --- |
| GPT-6.3-Astra | medium | 6m 20s | 1,511 | 289 | [0/5/5](reviews/p5-music-discovery/gpt-6.3-astra/v1/summary.md)<sup>†</sup> | 7.5<sup>†</sup> | [0/3/9](reviews/p5-music-discovery/gpt-6.3-astra/v1/visual-summary.md)<sup>†</sup> |
| Opus 5.6<sup>★♥</sup> | medium | 9m 30s<sup>‡</sup> | 2,811 | 735 | [0/2/7](reviews/p5-music-discovery/opus-5.6/v1/summary.md)<sup>†</sup> | 3.3<sup>†</sup> | [0/2/11](reviews/p5-music-discovery/opus-5.6/v1/visual-summary.md)<sup>†</sup> |
| Sonnet 5.6 | medium | 11m 33s<sup>‡</sup> | 2,375 | 600 | [0/6/6](reviews/p5-music-discovery/sonnet-5.6/v1/summary.md)<sup>†</sup> | 4.7<sup>†</sup> | [0/5/10](reviews/p5-music-discovery/sonnet-5.6/v1/visual-summary.md)<sup>†</sup> |
| Gemini-4-neon | medium | 9m 56s<sup>‡</sup> | 3,227 | 560 | [1/8/6](reviews/p5-music-discovery/gemini-4-neon/v1/summary.md)<sup>†</sup> | 4.3<sup>†</sup> | [0/10/6](reviews/p5-music-discovery/gemini-4-neon/v1/visual-summary.md)<sup>†</sup> |

## Reviewers

| Reviewer | Time (avg) | Real | Edge Case | False Positive | Inflated |
| --- | ---: | ---: | ---: | ---: | ---: |
| Astra<sup>★</sup> | 34s | 17 (77.3%) | 5 (22.7%) | 0 (0.0%) | 4 (18.2%) |
| Fable | 2m 33s | 21 (67.7%) | 9 (29.0%) | 1 (3.2%) | 1 (3.2%) |
