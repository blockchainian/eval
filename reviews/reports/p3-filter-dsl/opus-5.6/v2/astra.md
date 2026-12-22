## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -p "test_*.py"` — 47 个测试全部通过，耗时 0.290 秒，退出码 0。

## Findings

### High
1. **合法的长整数被错误拒绝** (`src/filter_dsl/parser.py:200-204`)
   - **Evidence**: 直接调用 `int(token.value)`，超过 Python 的十进制转换位数限制时抛出 `ParseError`。`tests/test_filter_dsl.py:325-328` 还明确断言 10,000 位整数必须解析失败。
   - **Impact**: `SPEC.md:99,158` 允许任意正数位的整数字面量，并要求转换为 `int`。实现额外引入了规格未规定的长度限制，导致合法表达式无法解析或编译。

### Medium
None.

### Low
1. **缺少非字典 Mapping 的字段解析测试** (`tests/test_filter_dsl.py:344-385`)
   - **Evidence**: 字段解析测试全部使用普通 `dict`，没有覆盖 `UserDict` 或 `MappingProxyType` 等其他 `Mapping` 实现。
   - **Impact**: `SPEC.md:178-180` 要求每层字段解析都支持 `Mapping`。当前实现正确，但如果后续误将类型判断收窄为 `dict`，现有测试无法发现。

2. **两个定位异常类重复实现相同逻辑** (`src/filter_dsl/errors.py:8-35`)
   - **Evidence**: `LexError` 和 `ParseError` 的字段声明、构造函数及 `__str__` 实现完全相同。
   - **Impact**: 异常属性初始化和格式化逻辑需要同步维护两份，可以通过共享内部基类消除重复，同时保留两个公开异常类型。

COUNTS: H=1 M=0 L=2