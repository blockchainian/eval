## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v`：21 个测试全部通过，0 失败，0 错误，耗时 0.004 秒。

## Findings

### High
1. **带默认值的映射可能把缺失字段当成已有字段** (`src/filter_dsl/comparison.py:47`)
   - **Evidence**: 字段解析只用 `field.get(key, _MISSING)` 判断键是否存在。对于继承 `Mapping.get`、`__contains__` 返回 `False`、`__getitem__` 为缺失键返回 `None` 的映射，`get` 会返回 `None`，跳过缺失判断。此时 `x == null` 返回 `True`。
   - **Impact**: 违反 `SPEC.md:35-40` 的字段解析和严格相等要求。缺失字段与显式 `None` 混淆，也会导致排序和包含操作错误地抛出异常。

### Medium
None.

### Low
1. **不可变性测试无法发现编译结果被改写** (`tests/test_filter_dsl.py:213`)
   - **Evidence**: 测试只尝试覆盖 `matches` 方法。即使删除 `src/filter_dsl/program.py:18` 的 `frozen=True`，保留 `slots=True`，该赋值仍会失败，测试仍能通过，而 `_instructions` 已经可以重新赋值。
   - **Impact**: 未有效保护 `SPEC.md:16` 要求的编译结果不可变性。当前实现本身使用了冻结的数据类和元组。

COUNTS: H=1 M=0 L=1
