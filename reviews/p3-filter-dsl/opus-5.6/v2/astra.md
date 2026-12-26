## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v`：51 项全部通过，耗时 0.185 秒，退出码 0。

## Findings

### High
1. **合法的超长整数被拒绝** (`src/filter_dsl/parser.py:193-197`)
   - **Evidence**: `_convert_number` 将 Python 整数转换位数限制触发的 `ValueError` 转为 `ParseError`。`tests/test_filter_dsl.py:339-343` 明确断言 5,000 位整数应被拒绝，本次测试通过也证实了该行为。
   - **Impact**: `SPEC.md:99,158` 未限制整数位数，要求无小数点的数字转换为 `int`。符合语法的超长整数无法解析或编译。

### Medium
None.

### Low
1. **测试未收窄联合类型就访问属性** (`tests/test_filter_dsl.py:231`)
   - **Evidence**: `parse()` 返回 `Expr`，测试直接访问 `comparison.value.value`。`UnaryExpr` 和 `BinaryExpr` 没有 `value` 属性，`ListLiteral` 也没有 `value` 属性。前面的 `assertEqual` 无法静态收窄这些类型。
   - **Impact**: 测试存在静态类型检查缺口，当前运行结果不受影响。

2. **两种定位错误重复实现相同逻辑** (`src/filter_dsl/errors.py:11-20`)
   - **Evidence**: `LexError` 和 `ParseError` 在第 11–20、26–35 行重复定义完全相同的字段、初始化逻辑和错误格式化方法。
   - **Impact**: 修改错误位置或消息格式时需要同步维护两份实现。

COUNTS: H=1 M=0 L=2
