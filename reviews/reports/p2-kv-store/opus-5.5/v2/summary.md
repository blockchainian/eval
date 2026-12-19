# 评审汇总：p2-kv-store / opus-5.5 (v2)

- **去重校准后问题数**：`0/1/2`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. collect_live materializes the full store into two successive BTreeMaps for scan_prefix (even with limit Some(0)/Some(1) or no transactions), len, and is_empty (astra, fable)

## Low

1. set() reads clock.now_ms() twice (in find_live and again when computing expires_at_ms), risking timestamp inconsistency across an expiration boundary (astra)
2. Combined conditional set options are not tested on expired keys (astra, fable)
