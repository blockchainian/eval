## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v`:通过,`Ran 35 tests in 0.010s`,`OK`,0 失败 0 错误。
- manifest 核对:只改了 `src/filter_dsl/__init__.py`,其余为新增文件;SPEC 没有指定只读文件,无违规。

## Findings

### High
1. **超长整数字面量抛出裸 `ValueError`,不在 `FilterError` 体系内** (`src/filter_dsl/lexer.py:169`)
   - **Evidence**: `_scan_number_literal` 直接 `int(lexeme)`,`tokenize`、`parse_filter`、`compile_filter` 都没有捕获。Python 3.11+ 默认限制十进制字符串转整数为 4300 位,所以 `x == ` 后接 4301 位以上数字时,`compile_filter` / `evaluate_filter` 抛 `ValueError: Exceeds the limit (4300 digits)...`。这条是按代码和 Python 3.11 的已知行为静态推出的,按规则没有实际运行验证。同文件 166 行的 `float(lexeme)` 无此限制。
   - **Impact**: SPEC §2 规定整数字面量是“一个或多个数字”且表示 `int`,没有长度上限;§1 要求错误都归在公共基类之下。合法输入既没编译成功,也没报 `FilterSyntaxError`,只捕获 `FilterError` 的调用方会被未处理异常打穿。只在极端长度输入下触发,实际影响面很小,但按评分表属于未处理崩溃和错误类型不符。

### Medium
None.

### Low
1. **优先级和结合性测试没有区分力** (`tests/test_grammar.py:11`)
   - **Evidence**:
     - `test_not_binds_tighter_than_and_which_binds_tighter_than_or`(11–18 行)只验证了 `AND > OR`。第一条表达式被 `a == true OR` 短路,恒为 `True`;第二条按 `NOT (a == true AND b == false) OR c == false` 解析同样得 `False`。整个测试集里没有任何用例在 `NOT` 比 `AND` 松时会失败。
     - `test_and_and_or_left_associative_short_circuiting`(20–27 行)在右结合下结果和求值顺序完全相同,没有通过 `filter_dsl.parser.parse_filter` 的 AST 断言结合方向。
   - **Impact**: SPEC 测试要求里的 “`NOT` > `AND` > `OR`” 和 “left-associativity of `AND` and `OR`” 只被名义覆盖,这两处回归测试抓不住。实现本身经静态核对是正确的。

COUNTS: H=1 M=0 L=1
