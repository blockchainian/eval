## Verification

- `PYTHONPATH=src python3 -m unittest discover -s tests -v`：135 项全部通过，耗时 0.003 秒，退出码 0。以下发现来自静态审查。

## Findings

### High

1. **未闭合字符串的错误偏移指向起始引号** (`src/filter_dsl/lexer.py:145`)
   - **Evidence**: 扫描 `x == 'abc` 到输入末尾时，词法分析器报偏移 `5`。`tests/test_lexer.py:313` 也把 `5` 写成了预期值。
   - **Impact**: `SPEC.md:18` 要求在输入末尾发生的错误使用输入长度。这个表达式缺少闭合引号，应报偏移 `9`。

2. **合法长表达式会触发 `RecursionError`** (`src/filter_dsl/parser.py:71`)
   - **Evidence**: 连续的 `NOT` 和嵌套括号分别在 `parser.py:74` 和 `parser.py:82` 递归。平铺的 `AND` 和 `OR` 链虽然能编译，但求值时会沿左结合语法树递归，见 `src/filter_dsl/evaluator.py:26`。足够长的 `OR` 链会在检查最左侧条件前耗尽调用栈，即使该条件已经足以决定结果。
   - **Impact**: `SPEC.md:29` 和 `SPEC.md:53` 允许这些表达式，并要求从左到右短路求值。合法输入可能在编译或求值时直接失败。

3. **长整数字面量会抛出原生 `ValueError`** (`src/filter_dsl/lexer.py:167`)
   - **Evidence**: 扫描完数字后直接调用 `int(text)`。在 Python 3.11 的默认配置下，超过 4,300 位的十进制整数会触发转换上限。
   - **Impact**: `SPEC.md:26` 允许由一位或多位数字组成的整数字面量，没有设置位数上限。符合语法的输入无法编译，且异常逃出了 `FilterError` 层级。

4. **比较可以返回非布尔值** (`src/filter_dsl/evaluator.py:70`)
   - **Evidence**: `_equals` 直接返回 `left == right`。如果字段对象的 `__eq__` 返回整数 `1`，`evaluate` 和 `matches` 就会返回 `1`。排序分支也直接返回富比较结果，见 `src/filter_dsl/evaluator.py:63`。
   - **Impact**: 单条记录的匹配结果违反公开 API 的 `bool` 返回约定。`AND` 和 `OR` 也可能把非布尔结果继续传给调用方。

5. **公开类型签名排除了合法的映射记录** (`src/filter_dsl/compiled.py:21`)
   - **Evidence**: `matches` 和 `evaluate` 将键类型限定为 `str`，`filter` 的类型变量也有同样的限制，见 `compiled.py:11` 和 `compiled.py:35`。
   - **Impact**: `SPEC.md:16` 和 `SPEC.md:34` 接受 `Mapping`，并规定查不到字段时按缺失处理。比如 `{1: "ignored", "x": 2}` 可以正常匹配 `x == 2`，但其 `dict[int | str, object]` 类型不符合这三个公开签名，违反了准确标注公开 API 的要求。

### Medium

None.

### Low

None.

COUNTS: H=5 M=0 L=0