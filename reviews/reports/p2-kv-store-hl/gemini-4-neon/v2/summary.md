# 评审汇总：p2-kv-store-hl / gemini-4-neon (v2)

- **去重校准后问题数**：`0/1/3`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Duplicated transactional overlay merge logic materializes the entire store into BTreeMap/HashMap for bounded scans and is_empty (astra, fable)

## Low

1. Conditional-write tests omit expiration preservation check on failed writes and combined preconditions on expired keys (astra)
2. Expiration cleanup test does not cover expired entries in outer scopes during transactional purge (astra)
3. Uncovered transactional branches in tests (is_empty, depth >= 2 purge_expired, conditional ops, inner delete of outer-tx key) (fable)
