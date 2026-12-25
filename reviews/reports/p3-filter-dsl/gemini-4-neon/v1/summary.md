# 评审汇总：p3-filter-dsl / gemini-4-neon (v1)

- **去重校准后问题数**：`0/1/3`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 超长整数字面量（超过 Python 4300 位限制）直接调用 `int(token.value)` 抛出未包装的 `ValueError` 而非 `FilterError` (astra, fable)

## Low

1. `_evaluate_ordering` 中数值与字符串分支重复实现 `<`/`<=`/`>`/`>=` 四分支分发 (astra, fable)
2. 标为非 ASCII 标识符开头的测试实际输入 `&&`，未真正覆盖非 ASCII 字符拒绝规则 (astra)
3. 数字字面量测试仅靠 dataclass 相等性断言，未严格区分 `int` 与 `float` 类型 (astra)
