## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v`：通过，`Ran 68 tests in 23.341s`，`OK`，退出码 0。
- 这条命令前几次被 PreToolUse:Bash 钩子超时拒掉（command hook 2/3/4/5 都超时过），重试后才跑成。

## Findings

### High
None.

### Medium
None.

### Low
1. **内部类型标注有缺口** (`src/filter_dsl/comparisons.py:79`)
   - **Evidence**: `_compare_order(self, left: object, right: object)` 靠 4 处 `# type: ignore[operator]` 压掉类型检查（`comparisons.py:82,84,86,88`），因为 `_is_number` 只返回 `bool`，不做类型收窄（`comparisons.py:135`）。另外 `errors.py:7` 在基类 `FilterError` 上声明了 `message: str`，但基类构造器不赋值，`FilterError("x").message` 会抛 `AttributeError`。
   - **Impact**: SPEC 要求公开字段的类型标注准确，基类这条标注不成立。库本身只抛两个子类，行为不受影响。

2. **走不到的防御性代码** (`src/filter_dsl/parser.py:78`)
   - **Evidence**: 共三处。
     - `parser.py:78-80` 返回前过滤 `None` 占位。成功解析时占位一定已全部回填，这个过滤永远不生效；真要生效反而会让 `SkipRightOperand.target` 错位。
     - `lexer.py:97` 的 `if whitespace else position`：`[ \t\n\r]*` 必然匹配，else 分支走不到。
     - `lexer.py:151` 的 `while text := unescaped_text.match(...)`：条件恒真，实际就是 `while True`。
   - **Impact**: 不影响行为，只是局部多余代码，容易让读者误以为这些分支可达。

COUNTS: H=0 M=0 L=2
