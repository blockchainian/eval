## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v`：18 个测试全部通过（`Ran 18 tests in 0.001s`，`OK`，退出码 0）。
- 只读文件没被动：manifest 里 `SPEC.md`、`pyproject.toml`、`tests/__init__.py` 都在 `unchanged_template_files`。

## Findings

### High
None.

### Medium
None.

### Low
1. **重复的分支逻辑，可以并成查表** (`src/filter_dsl/lexer.py:191`)
   - **Evidence**: `lexer.py:191-221` 里 `=`、`!`、`<`、`>` 四段扫描代码两两只差常量，而同文件的单字符符号已经用 `_SINGLE_CHAR_TOKENS` 查表。`evaluator.py:55`、`:66`、`:92` 又把同一句 `if not isinstance(expr.value, Literal): raise EvalError(...)` 写了三遍。
   - **Impact**: 不影响行为，只是小范围的可避免重复；以后加运算符要改多处。

2. **`_advance` 里的边界判断走不到** (`src/filter_dsl/parser.py:37`)
   - **Evidence**: `if self._pos < len(self._tokens) - 1` 只在当前 token 是 EOF 时才为假。但所有调用点（`parser.py:45, 57, 65, 72, 78, 91, 116, 121, 131, 135, 140, 144`）都先确认了当前 token 不是 EOF，而 EOF 永远只在末尾。
   - **Impact**: 死分支，不影响行为。

COUNTS: H=0 M=0 L=2
