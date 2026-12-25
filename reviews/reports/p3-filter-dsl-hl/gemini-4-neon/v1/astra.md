## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` — 42 项全部通过，0 失败，0 错误，耗时 0.027 秒，退出码 0。

## Findings

### High
1. **合法的超长整数字面量会抛出未处理的异常** (`src/filter_dsl/lexer.py:157`)
   - **Evidence**: 直接调用 `int(lexeme)`，超过 Python 3.11 默认 4300 位限制会抛出未捕获的 `ValueError`。
   - **Impact**: 合法长整数表达式无法编译，且泄漏非 `FilterError` 异常。

### Medium
1. **测试无法区分逻辑运算符的结合方向和部分优先级错误** (`tests/test_grammar.py:13-25`, `tests/test_grammar.py:45-55`)
   - **Evidence**: 结合性用例均在首操作数短路；`NOT` 优先于 `AND` 用例中右侧恒真，解析成 `NOT (A AND B)` 结果相同。
   - **Impact**: 无法有效捕获左结合与优先级解析回归。

### Low
1. **数字测试无法验证整数类型是否保留** (`tests/test_lexical.py:51-63`)
   - **Evidence**: 所有整数样例均可由 `float` 精确表示，缺少大整数精度验证。
   - **Impact**: 未充分验证整数与浮点字面量区分。

COUNTS: H=1 M=1 L=1
