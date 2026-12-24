## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` — 33 项全部通过，0 失败，0 错误，耗时 0.235 秒，退出码 0。

## Findings

### High
1. **合法的超长整数字面量被拒绝** (`src/filter_dsl/lexer.py:77-81`)
   - **Evidence**: 直接调用 `int(text)`，并将其抛出的 `ValueError` 转成 `FilterSyntaxError`。Python 3.11 默认限制十进制整数转换为 4300 位，因此由 `1` 后接 4300 个 `0` 组成的合法整数会被拒绝。
   - **Impact**: 违反 `SPEC.md:26`。整数语法没有位数上限，符合语法的表达式却无法编译。

### Medium
None.

### Low
1. **左结合性测试无法区分左右结合** (`tests/test_filter_dsl.py:142-150`)
   - **Evidence**: 两个用例都在首个操作数处短路。即使解析器改成右结合，结果和跳过的操作数也完全相同。
   - **Impact**: `SPEC.md:63` 明确要求覆盖左结合性。现有测试只能验证短路，无法发现结合方向的回归。

2. **缺少编译结果不可变性的测试** (`tests/test_filter_dsl.py:365-380`)
   - **Evidence**: 现有测试验证了重复匹配和迭代过滤，没有验证编译结果能否被修改。当前实现使用冻结的数据类和元组，静态检查未发现可变性缺陷。
   - **Impact**: `SPEC.md:16` 要求编译结果不可变。移除冻结约束后，现有测试仍能通过。

COUNTS: H=1 M=0 L=2
