# 评审汇总：p2-kv-store / opus-5.6 (v1)

- **去重校准后问题数**：`0/1/2`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. `collect_live_entries` materializes the full visible store into a temporary `BTreeMap` for `scan_prefix` (even with `limit` `Some(0)`/`Some(1)` or no active transaction), `len`, and `is_empty` (astra, fable)

## Low

1. Combined conditional `set` options are not tested on expired keys (astra)
2. `purge_expired` inside a transaction turns expired writes into `Change::Delete` tombstones instead of removing them from the innermost layer (fable)
