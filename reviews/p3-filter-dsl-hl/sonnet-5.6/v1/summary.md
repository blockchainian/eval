# 评审汇总：p3-filter-dsl-hl / sonnet-5.6 (v1)

- **去重校准后问题数**：`0/0/3`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. 超长数字字面量边界处理不一致：超过 Python 4300 位默认上限的超长整数被拒绝并抛出 `FilterSyntaxError`，超长浮点静默溢出为 `inf` (fable)
2. 左结合性测试无法区分左右结合 (astra)
3. 缺少编译后过滤器不可变性的测试 (fable)
