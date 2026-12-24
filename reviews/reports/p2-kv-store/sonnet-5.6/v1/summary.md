# 评审汇总：p2-kv-store / sonnet-5.6 (v1)

- **去重校准后问题数**：`0/2/3`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. `iter_live` 每次推进都线性遍历全部事务层，嵌套深度增加时 `scan_prefix` 与 `len` 退化为 O(K × (D + 1))，最坏达 O(D²) (astra)
2. 事务内 `purge_expired` 将仅在当前层新建的过期键替换为 `None` 删除标记，保留无用节点并在内层提交时继续传给父层 (astra)

## Low

1. 正数扫描上限测试中存活匹配键数恰好等于上限，未验证截断行为 (astra)
2. 组合写入条件测试仅覆盖 `Live` 与 `Absent`，缺少 `Expired` 键的校验顺序用例 (astra)
3. 事务清理测试仅断言清理数量为 1，无法确认实际清理的是最内层而非外层或基础层 (astra)
