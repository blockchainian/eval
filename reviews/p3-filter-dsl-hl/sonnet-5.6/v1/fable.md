## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v`：通过，`Ran 33 tests in 2.413s`，`OK`，退出码 0。
- manifest 里只改了 `src/filter_dsl/__init__.py`，`SPEC.md` 没指定只读文件，没有违规改动。

## Findings

### High
None.

### Medium
None.

### Low
1. **超长数字字面量的边界处理不一致** (`src/filter_dsl/lexer.py:74`)
   - **Evidence**: `_convert_number` 对整数走 `int(text)`，超过 CPython 默认 4300 位上限时被转成 `FilterSyntaxError("integer literal is too long")`（`lexer.py:77-81`）。带小数点的走 `float(text)`（`lexer.py:74-75`），没有对应保护，几百位的整数部分会静默变成 `inf`。这是静态推断，没有测试覆盖这两种情况。
   - **Impact**: `SPEC.md` §2 规定数字字面量是“一个或多个整数位”，没设长度上限，所以语法上合法的超长整数被当成语法错误拒掉。同样量级的浮点字面量却被接受成 `inf`，`x == <超长>.0` 会匹配值为 `inf` 的记录。只在极端输入下出现，不影响正常用法。

2. **没有测试验证编译后过滤器的不可变性** (`tests/test_filter_dsl.py:365`)
   - **Evidence**: `CompiledFilterTests`（365-380 行）只测了重复调用 `matches` 和 `filter` 返回列表，没有断言给 `Filter` 赋值会失败。实现靠 `@dataclass(frozen=True, slots=True)`（`src/filter_dsl/evaluator.py:22`）加元组程序保证不可变，读代码看是成立的。
   - **Impact**: `SPEC.md` §1 要求过滤器“reusable, immutable”，其中 immutable 这一半没有回归保护。其余测试类别覆盖完整。

COUNTS: H=0 M=0 L=2
