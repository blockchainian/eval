## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` → `Ran 20 tests in 0.002s`, `OK`,全部通过。
- 只读文件没被动:`SPEC.md`、`pyproject.toml`、`tests/__init__.py` 都在 `unchanged_template_files` 里。

## Findings

### High
None.

### Medium
None.

### Low
1. **左结合测试其实没验证结合性** (`tests/test_lexical_and_syntax.py:140`)
   - **Evidence**: `test_left_associativity_of_and_and_or` 的三个断言(145、149、153 行)全靠短路结果判断。把解析器改成右结合,求值顺序和结果完全一样,测试照样过。142、147 行注释写的是 `a == 0`,代码里实际是 `a == 1`。
   - **Impact**: SPEC 测试要求里点名要覆盖 "left-associativity of `AND` and `OR`",这一项实际没被验证。实现本身是对的(`parser.py:58-61`、`68-71` 循环左折叠)。

2. **在输入末尾才发现的词法错误,报的不是输入长度** (`src/filter_dsl/lexer.py:128`)
   - **Evidence**: 未闭合字符串报开引号位置(110、128 行),`x == "unterminated` 报 5 而不是 18。`3.` 报小数点位置(149 行),`x == 3.` 报 6 而不是 7。测试 `tests/test_lexical_and_syntax.py:84-86,94-95` 把这些值固定了下来。
   - **Impact**: SPEC §1 说错误发生在输入末尾时偏移等于输入长度,§2 对这两类只说 "relevant offset" 或 "is an error"。两种读法都说得通,属于边界歧义;如果验收按 §1 来,这几个位置会对不上。

3. **`value` 类型太宽,带出不可达的守卫和没人读的数据** (`src/filter_dsl/lexer.py:77`)
   - **Evidence**: `Token.value: Scalar` 和 `ComparisonNode.value: Scalar | tuple[Scalar, ...]`(`ast_nodes.py:29`)没按 token 种类或运算符区分,共 4 处:
     - `parser.py:109`、`parser.py:119` 的 `not isinstance(token.value, str)` 永远为假。
     - `evaluator.py:64` 靠 `assert isinstance(items, tuple)` 收窄类型。
     - `_evaluate_ordering` 和 `_evaluate_contains` 的 `right` 签名带上了不可能出现的 `tuple`(`evaluator.py:78,92`)。
     - `_KEYWORDS` 里的 `"AND"`、`"OR"`、`"NOT"`、`"in"`、`"contains"`(`lexer.py:61-65`)和各标点、运算符 token 的 `value`,解析器从不读。
   - **Impact**: 内部类型安全缺口加死代码,不影响行为。

4. **比较运算符扫描有四段近似重复的分支** (`src/filter_dsl/lexer.py:195`)
   - **Evidence**: 195-225 行对 `=`、`!`、`<`、`>` 各写了一段几乎一样的"看下一个字符是不是 `=`"逻辑,约 30 行。同文件已经有 `_SINGLE_CHAR_TOKENS` 这种查表写法,双字符运算符可以用同样的表处理。
   - **Impact**: 局部可避免的重复,不影响行为。

COUNTS: H=0 M=0 L=4
