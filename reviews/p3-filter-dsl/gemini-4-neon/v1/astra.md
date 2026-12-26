## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` — 27 项全部通过，耗时 0.014 秒，退出码 0。

## Findings

### High
1. **合法长整数会触发未处理的 ValueError** (`src/filter_dsl/parser.py:182`)
   - **Evidence**: 词法分析器允许任意长度数字，解析器直接调用 `int(token.value)`，超过 Python 3.11 默认 4300 位限制会抛出未捕获 `ValueError`。
   - **Impact**: 合法长整数表达式解析失败。

### Medium
None.

### Low
1. **非 ASCII 标识符测试没有覆盖目标输入** (`tests/test_filter_dsl.py:159`)
   - **Evidence**: 标为 `non-ascii identifier start` 的用例实际用 `x == 1 && y`，触发错误的是 `&`。
   - **Impact**: 无法保护非 ASCII 字符开头的词法拒绝规则。

2. **数字字面量测试无法识别整数与浮点数类型混淆** (`tests/test_filter_dsl.py:177`)
   - **Evidence**: 通过 dataclass 相等性检查字面量，Python 中 `Literal(21.0) == Literal(21)` 成立。
   - **Impact**: 未直接验证 `int` 与 `float` 区分。

3. **排序运算符分派重复实现** (`src/filter_dsl/evaluator.py:46`)
   - **Evidence**: 第 46–54 行与 56–64 行分别为数字和字符串重复实现四分支比较逻辑。
   - **Impact**: 局部可避免重复。

COUNTS: H=1 M=0 L=3
