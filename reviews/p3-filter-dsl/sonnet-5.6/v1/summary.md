# 评审汇总：p3-filter-dsl / sonnet-5.6 (v1)

- **去重校准后问题数**：`0/0/3`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. 解析器采用显式栈而非规格要求的递归下降算法，静态走查无行为差异 (both)
2. 超过 Python 4300 位默认上限的超长整数字面量被拒绝并抛出 `ParseError` (fable)
3. 词法测试存在小缺口：两处 `LexError` 位置断言允许双值且缺少单引号字符串转义用例 (both)
