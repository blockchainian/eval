## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v`：27 个测试全部通过，耗时 0.013 秒，退出码 0。

## Findings

### High

1. **合法的超长整数会触发未处理的 `ValueError`** (`src/filter_dsl/parser.py:179`)
   - **Evidence**: 词法分析器接受任意长度的数字串，解析器直接调用 `int(token.value)`。Python 3.11 默认限制十进制整数转换为 4300 位，因此 `x == ` 后接 4301 个 `1` 会触发 `ValueError`。
   - **Impact**: `SPEC.md:99,158` 没有限制整数位数，并要求将整数文本转换为 `int`。合法表达式无法解析，`compile_filter` 同样会失败。

### Medium

None.

### Low

1. **测试没有收窄联合类型就访问属性** (`tests/test_filter_dsl.py:272`)
   - **Evidence**: 第 272、274 行直接访问 `age_cmp.value.value` 和 `score_cmp.value.value`。`ComparisonExpr.value` 的类型是 `Literal | ListLiteral`，后者没有 `value` 属性。前面的 `assertEqual` 没有收窄这个联合类型。
   - **Impact**: 测试运行通过，但存在静态类型安全缺口。

2. **缺少 `OR` 正常返回右侧结果的测试** (`tests/test_filter_dsl.py:466`)
   - **Evidence**: 第 470–476 行覆盖了左侧为真时跳过右侧，以及左侧为假时右侧抛出异常。没有覆盖左侧为假、右侧正常返回布尔值的情况。
   - **Impact**: `SPEC.md:210` 要求此时返回右侧求值结果。即使实现执行了右侧却错误地丢弃其正常返回值，现有测试也无法发现。

COUNTS: H=1 M=0 L=2
