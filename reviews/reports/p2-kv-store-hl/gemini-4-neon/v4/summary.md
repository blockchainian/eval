# 评审汇总：p2-kv-store-hl / gemini-4-neon (v4)

- **去重校准后问题数**：`0/1/3`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 事务内计数与 `is_empty()` 等路径测试覆盖不足：事务内 `count_live()` 断言值与事务前相同，且缺少事务内 `is_empty()`、条件写删、深度 ≥2 清理及三层全提交用例 (astra, fable)

## Low

1. 组合写入条件测试缺少过期键场景 (astra)
2. `purge_expired()` 与 `record_delete()` 重复实现事务层遮蔽删除逻辑 (astra)
3. `scan_prefix`、`count_live`、`is_empty` 的无事务快路径重复了 `MergedPrefixIter` 的前缀与过期过滤逻辑 (fable)
