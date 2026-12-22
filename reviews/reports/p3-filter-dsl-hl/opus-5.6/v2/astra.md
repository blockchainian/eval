## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -p "test_*.py"` — 44 个测试全部通过，耗时 0.275 秒，退出码 0。

## Findings

### High
1. **合法的超长整数被拒绝** (`src/filter_dsl/lexer.py:151-156`)
   - **Evidence**: `_convert_integer` 将 Python 的整数转换位数限制触发的 `ValueError` 转成了 `FilterSyntaxError`。`tests/test_syntax.py:122-123` 还明确要求拒绝 5000 位整数，该测试已通过。
   - **Impact**: `SPEC.md:26` 允许一个或多个整数数字，没有规定长度上限。合法的长整数表达式无法编译，且接受范围取决于解释器配置。

### Medium
None.

### Low
1. **结合性测试无法区分左右结合** (`tests/test_evaluation.py:197-209`)
   - **Evidence**: 连续 `AND` 和 `OR` 的测试只比较布尔结果，左右结合在全部输入组合下结果都相同。第 216–217 行的短路测试也无法区分两种结合方式。
   - **Impact**: `SPEC.md:63` 明确要求覆盖左结合性。当前实现采用左结合，但测试无法发现解析器改成右结合的回归。

COUNTS: H=1 M=0 L=1