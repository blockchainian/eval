## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` — 76 项测试全部通过，耗时 0.669 秒，退出码 0。

## Findings

### High
None.

### Medium
None.

### Low
1. **字符串末尾的孤立反斜杠缺少测试** (`src/filter_dsl/lexer.py:142-144`)
   - **Evidence**: 转义字符缺失时有独立的处理分支。`tests/test_lexical.py:128-138` 覆盖了未闭合字符串、转义引号和非法转义字符，但没有覆盖以单个反斜杠结束的输入。
   - **Impact**: `SPEC.md:62` 要求验证词法错误的精确位置。这个边界分支的错误位置缺少回归保护。

2. **语法错误位置断言重复实现** (`tests/test_grammar.py:96-102`)
   - **Evidence**: `tests/test_lexical.py:120-126` 完整重复了同一个 `assert_syntax_error_offsets` 方法。
   - **Impact**: 两处维护相同的异常类型和偏移量检查逻辑，后续修改容易遗漏其中一处。

COUNTS: H=0 M=0 L=2
