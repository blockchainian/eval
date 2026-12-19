# 评审汇总：p2-kv-store / gemini-4-neon (v2)

- **去重校准后问题数**：`0/1/4`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Transactional scan_prefix, len, and is_empty materialize the full merged view into a BTreeMap before applying limits or counting (astra, fable)

## Low

1. Conditional-write tests omit validation-precedence combinations with expected_version and combined options on expired keys (astra)
2. Expiration purge test clears base expired entries before opening a transaction, leaving outer-layer retention untested (astra)
3. Minor code duplication in store.rs (Entry construction, transactional delete/remove, and prefix range iteration) (fable)
4. Missing transactional edge-case tests (depth >= 2 purge_expired / key_exists_below loop, transactional len() expiration filtering, depth-3 rollback, and failed conditional set inside a transaction) (fable)
