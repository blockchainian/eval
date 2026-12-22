# 评审汇总：p2-kv-store / gemini-4-neon (v3)

- **去重校准后问题数**：`0/0/3`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. Minor code duplication in `src/store.rs` (no-tx vs merged scan/count paths, `Entry` construction, `purge_expired` vs `apply_delete` tombstone logic, and prefix scan heap push) (astra, fable)
2. Conditional-write tests do not cross-test error precedence when both existence and version preconditions fail (astra)
3. Minor transactional edge-case test gaps (deleting a key created in the same tx layer, in-tx conditional writes/deletes, committing after `purge_expired` tombstone, in-tx expired entry shadowing in scan/`len`, depth-3 mixed commit/rollback, and `Display` content) (fable)
