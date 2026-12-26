## Verification

- `PYTHONPATH=src python3 -m unittest discover -s tests -v` — 35 个测试全部通过，耗时 0.010 秒，退出码 0。
- 其余结论来自静态审查。未修改文件，未发现第三方依赖或只读文件违规。

## Findings

### High

1. **合法长整数触发未处理的 `ValueError`** (`src/filter_dsl/lexer.py:169`)
   - **Evidence**: 直接调用 `int(lexeme)`。Python 3.11 默认限制十进制整数转换为 4300 位，`x == ` 后接 4301 个 `1` 就会触发该限制。
   - **Impact**: 规格第 2 条没有限制整数位数。合法表达式无法编译，还会抛出过滤器异常体系之外的异常。

2. **未闭合字符串的报错位置指向开引号** (`src/filter_dsl/lexer.py:124`, `src/filter_dsl/lexer.py:141`)
   - **Evidence**: 两处在输入结束时都使用 `start` 报错。例如 `x == "abc` 返回偏移量 5，输入结束位置是 9。`tests/test_lexical.py:92-94` 也固定了这个错误预期。
   - **Impact**: 违反规格第 1 条对输入结束时错误位置的明确要求，普通未闭合字符串和末尾悬空反斜杠均受影响。

### Medium

1. **优先级和左结合性测试无法识别错误实现** (`tests/test_grammar.py:11-27`)
   - **Evidence**: 第一个优先级用例在 `OR` 左侧就短路，第二个用例把 `NOT` 错误地作用于整个 `AND` 表达式也能通过。两个左结合性用例采用右结合解析时，结果和短路顺序同样不变。
   - **Impact**: 测试要求明确覆盖 `NOT` 优先于 `AND`，以及 `AND`、`OR` 的左结合性。现有断言无法验证这些要求，尽管解析器本身实现正确。

### Low

1. **排序比较重复实现运算符分派** (`src/filter_dsl/evaluator.py:75-93`)
   - **Evidence**: 数值和字符串分支分别完整重复了 `<`、`<=`、`>`、`>=` 的四组判断和执行逻辑。
   - **Impact**: 两类操作数只需要分别验证类型，后续比较逻辑可以共用。当前实现增加了重复维护成本。

COUNTS: H=2 M=1 L=1
