# 评审汇总：p3-filter-dsl-hl / gpt-6.3-astra (v3)

- **去重校准后问题数**：`0/0/4`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. `_resolve` 调用 `Mapping.get()`，对自定义 `__missing__` 的 `UserDict` 会把缺失字段当成显式值 (astra)
2. `FilterSyntaxError` 冗余存储 `position` 与 `offset` 两个可变属性 (fable)
3. `Comparison.operator` 与 `Token.kind` 使用裸 `str`，存在内部类型安全缺口 (fable)
4. 不可变性测试只尝试覆盖 `matches` 方法，未验证冻结字段 `_instructions` 的不可变性 (astra)
