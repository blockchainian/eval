# 评审汇总：p3-filter-dsl / gpt-6.3-astra (v3)

- **去重校准后问题数**：`0/0/4`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. 手工构造 AST 传入非法运算符时被静默求值而非抛出 `EvalError` (fable)
2. 布尔表达式测试缺少右侧正常返回和嵌套布尔求值验证 (astra)
3. 显式栈防溢出与 `Decimal` 大整数解析机制缺少深嵌套和超长整数测试 (fable)
4. 测试未经类型收窄直接访问联合类型 `Expr` 的 `.value.items` 属性 (astra)
