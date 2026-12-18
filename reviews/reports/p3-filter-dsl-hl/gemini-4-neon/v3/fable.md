## Verification
- 运行 `PYTHONPATH=src python3 -m unittest discover -s tests -v`：退出码 0，`Ran 76 tests`，`OK`，无失败、无错误。
- 我把这条命令的输出重定向到了 `_review_artifacts/.test_out.txt`，看完就删了；源码、测试和配置都没动。
- `manifest.json` 里没有只读文件被改或被删；唯一改过的模板文件是 `src/filter_dsl/__init__.py`，`SPEC.md` 没把它列为只读。
- 下面的发现都来自静态阅读，没有运行验证。

## Findings

### High
None.

### Medium
1. **递归没有深度保护，合法的长表达式会抛 `RecursionError`** (`src/filter_dsl/evaluator.py:110`)
   - **Evidence**: `evaluate_expr` 对 `AndExpr`/`OrExpr` 的 `left` 递归（`evaluator.py:118-126`）。`_parse_and`/`_parse_or` 用循环构造左结合树（`parser.py:70-88`），所以 N 项的平铺 `a == 1 OR a == 2 OR ...` 能编译成功，求值时栈深约为 N。按默认递归上限 1000 推算，大约 1000 项时 `match`/`filter` 会抛 `RecursionError`。解析侧同理：每层括号占 4 帧（`parser.py:98-103`），大约 250 层嵌套括号或约 1000 个连续 `NOT`（`parser.py:90-94`）会在 `parse_filter` 里抛出。
   - **Impact**: 抛出的异常不在 `FilterError` 体系内，按 `SPEC.md` 第 1 条捕获 `FilterError` 的调用方接不住。规范没规定深度上限，所以定为健壮性缺陷而不是契约违规。测试里没有覆盖长链或深嵌套。

### Low
1. **先整体分词再解析，靠后的词法错误会盖住靠前的语法错误** (`src/filter_dsl/parser.py:195`)
   - **Evidence**: `parse_filter` 先调 `tokenize(source)` 把全部输入分完（`lexer.py:163-232`），再交给 `_Parser`。例如 `x == [1] AND y = 2`，报的是偏移 15 的孤立 `=`，而不是偏移 5 的 `[`；`x in 1 @` 报的是 `@` 的偏移 7，而不是 5。
   - **Impact**: `SPEC.md` 第 3 条要求操作数种类错误等按出错的偏移报告。输入里同时有两类错误时，报出来的不是最靠左的那个。规范没规定多个错误的先后，所以只是轻微偏差。

2. **在输入末尾才发现的词法错误，报的是 token 起点而不是输入长度** (`src/filter_dsl/lexer.py:134`)
   - **Evidence**: 未闭合字符串扫到末尾才出错，但 `lexer.py:120` 和 `lexer.py:134` 报的是开引号的偏移，例如 `x == "abc` 报 5，输入长度是 9。同样，`x == -` 报 5 而不是 6（`lexer.py:144`），`x == 3.` 报小数点的偏移 6 而不是 7（`lexer.py:153`）。测试把这个选择固定了下来（`tests/test_lexer.py:133-143`、`179-202`）。
   - **Impact**: `SPEC.md` 第 1 条写的是“错误发生在输入末尾时偏移等于输入长度”，而第 2 条对字符串只说“相关偏移”。两种读法都说得通，属于规范没约束清楚的边界，但和第 1 条的字面读法不一致。

COUNTS: H=0 M=1 L=2
