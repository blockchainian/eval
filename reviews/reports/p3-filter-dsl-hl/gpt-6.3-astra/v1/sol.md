## Verification

- `PYTHONPATH=src python3 -m unittest discover -s tests -v` — 29 项全部通过，0 项失败，耗时 0.002 秒。

## Findings

### High

1. **深层括号会让解析器抛出 `RecursionError`** (`src/filter_dsl/parser.py:78`)
   - **Evidence**: 每遇到一层括号，`_parse_unary` 就通过 `_parse_or` 和 `_parse_and` 再次进入自身。在 Python 默认递归限制下，给 `x == 1` 套 1000 层括号会在解析完成前耗尽调用栈。
   - **Impact**: 规格允许嵌套括号，且未设深度上限。合法表达式无法编译，深层未闭合表达式也可能在报告末尾偏移前抛出未封装的异常。

2. **单条匹配可能返回非布尔值** (`src/filter_dsl/evaluator.py:28`)
   - **Evidence**: `==` 直接返回字段的 `__eq__` 结果，排序分支也直接返回比较方法的结果（`src/filter_dsl/evaluator.py:66`）。例如，字段对象的 `__eq__` 返回字符串 `"match"` 时，`evaluate("x == 1", record)` 会原样返回该字符串。
   - **Impact**: `evaluate` 和 `CompiledFilter.matches` 承诺返回 `bool`，但裸比较会泄漏非布尔值。同一比较放进 `AND`、`OR` 或批量筛选时，又会按真值处理。

3. **公开类型标注排除了规格允许的映射** (`src/filter_dsl/evaluator.py:9`)
   - **Evidence**: `Record` 被声明为 `Mapping[str, object]`，并用于 `matches`、`filter` 和 `evaluate`（`src/filter_dsl/api.py:15`、`:18`、`:26`）。`Mapping` 的键类型是不变的，因此 `dict[str | int, int]` 即使包含表达式要读取的字符串字段，也无法通过这些 API 的静态类型检查。
   - **Impact**: 规格接受 Python `Mapping` 记录，只要求按字符串字段名查找。公开标注缩窄了合法输入范围，违反了准确标注的要求。

### Medium

None.

### Low

None.

COUNTS: H=3 M=0 L=0