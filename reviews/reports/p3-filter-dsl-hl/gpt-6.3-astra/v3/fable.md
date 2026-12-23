## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` → 15 个测试全部通过(`Ran 15 tests in 0.012s`,`OK`,退出码 0)。

## Findings

### High
None.

### Medium
None.

### Low
1. **语法错误的偏移量存了两份** (`src/filter_dsl/errors.py:14`)
   - **Evidence**: `FilterSyntaxError` 同时维护可变的 `position` 和 `offset` 属性，分别被 `__str__` 和测试读取。
   - **Impact**: 同一事实双源冗余状态。

2. **`Comparison` 的操作符是裸字符串,非法组合类型上拦不住** (`src/filter_dsl/comparison.py:46`)
   - **Evidence**: `Comparison.operator` 和 `Token.kind` 为裸 `str`，`matches` 仅凭操作数是否元组分发。
   - **Impact**: 内部类型安全缺口，正常路径不受影响。

COUNTS: H=0 M=0 L=2
