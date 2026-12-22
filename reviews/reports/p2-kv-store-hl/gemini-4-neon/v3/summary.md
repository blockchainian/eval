# 评审汇总：p2-kv-store-hl / gemini-4-neon (v3)

- **去重校准后问题数**：`0/1/3`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Tests never verify that a committed transactional delete removes a pre-existing store key, and multi-layer views (`scan_prefix`/`len`/`is_empty` at depth >= 2, in-tx `len` delta/`is_empty`, in-tx conditional ops, and depth-3 mixed commit/rollback) are unexercised (astra, fable)

## Low

1. Combined write preconditions on expired keys are untested (astra)
2. Prefix scan test has no non-matching key sorting after the matched prefix range (astra)
3. Duplicated transactional delete/tombstone logic between `purge_expired` and `apply_delete` in `src/store.rs` (astra)
