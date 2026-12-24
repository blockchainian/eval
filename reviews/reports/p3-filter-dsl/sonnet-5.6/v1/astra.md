## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` — 55 个测试全部通过，耗时 3.967 秒，退出码 0。
- 已按清单检查全部候选源码和测试，未发现只读文件被修改或删除。

## Findings

### High
1. **解析器未采用规定的递归下降算法** (`src/filter_dsl/parser.py:64–122`)
   - **Evidence**: `parse()` 使用操作数栈、运算符栈和优先级表，通过 `_reduce_binary_operators()` 归约表达式。括号和 `NOT` 也由循环处理。
   - **Impact**: 违反 `SPEC.md:5` 明确要求的递归下降解析器实现约束。现有语法测试通过，仍未满足该约束。

2. **合法长整数字面量被拒绝** (`src/filter_dsl/parser.py:178–185`)
   - **Evidence**: `_convert_number()` 直接调用 `int(token.value)`，并将 `ValueError` 转成 `ParseError`。在 CPython 3.11 默认配置下，`x == ` 后接 4301 个 `1` 就会触发此限制。
   - **Impact**: `SPEC.md:99,158` 允许一个或多个数字组成整数，未规定长度上限。合法表达式会因运行时的十进制转换限制而解析失败。

### Medium
None.

### Low
1. **两类词法错误未验证精确位置** (`tests/test_filter_dsl.py:111–115,134–140`)
   - **Evidence**: 测试通过 `assertIn` 接受多个位置，非法转义允许 3 或 4，尾随小数点允许 5 或 6。
   - **Impact**: 未满足 `SPEC.md:215` 对精确位置的测试要求，位置偏移一位的回归仍可能通过。

2. **单引号字符串缺少转义测试** (`tests/test_filter_dsl.py:90–100`)
   - **Evidence**: 单引号只测试了普通字符串，五种转义序列集中在双引号字符串中。
   - **Impact**: `SPEC.md:215` 要求覆盖两种引号下的转义行为，单引号内转义引号的处理错误可能漏检。

COUNTS: H=2 M=0 L=2
