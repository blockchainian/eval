## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v`：16 个测试全部通过（`Ran 16 tests in 0.002s`，`OK`）。

## Findings

### High
None.

### Medium
None.

### Low
1. **语法错误的偏移量存了两份** (`src/filter_dsl/errors.py:10`)
   - **Evidence**: `FilterSyntaxError` 同时声明 `position` 和 `offset`，在 `errors.py:15` 用 `self.position = self.offset = position` 赋同一个值；`__str__` 只读 `position`；`tests/test_syntax.py:43-44` 对两者各断言一次。
   - **Impact**: SPEC 只要求携带一个 0-based 偏移量。两个可写的公开属性表示同一状态，改了其中一个就会不一致，属于小范围的重复状态，不影响当前行为。

COUNTS: H=0 M=0 L=1

其余按 SPEC 逐条静态核对，没发现行为缺陷；只读文件没被改，测试覆盖了 SPEC 列出的各类场景。
