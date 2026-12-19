## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v`：通过，`Ran 46 tests`，`OK`，退出码 0。
- 清单核对：只读文件 `SPEC.md`、`pyproject.toml`、`tests/__init__.py` 都没被改。
- 跑测试时我把输出临时写到了 `.git/` 下的一个文件，看完已删除，`git status` 是干净的。

## Findings

### High
None.

### Medium
None.

### Low
1. **未闭合字符串的报错位置取了起始引号，而不是输入末尾** (`src/filter_dsl/lexer.py:144`)
   - **Evidence**: `read_string` 扫到输入结尾时抛 `FilterSyntaxError("unterminated string literal", start)`，151 行反斜杠结尾的情况也一样。`x == "abc` 报 5，输入长度是 9；`tests/test_lexical.py:101-105` 把 5 固定成了预期值。
   - **Impact**: SPEC 第 18 行说错误发生在输入末尾时，offset 等于输入长度；第 25 行只说“at the relevant offset”。两种读法都说得通，所以只算边界歧义，但按“末尾即输入长度”的读法，位置会对不上。

2. **先整体分词再解析，后面的词法错误会盖过前面的语法错误** (`src/filter_dsl/parser.py:146`)
   - **Evidence**: `Parser(tokenize(text)).parse()` 先把整串分完词，`Lexer.tokenize`（`src/filter_dsl/lexer.py:103-110`）遇到任何词法错误就直接抛出。`x == [1] AND y = 2` 报的是 `=` 的位置 15，而不是更靠前的 `[` 的位置 5；`== 1 @` 报 5，而不是 0。
   - **Impact**: SPEC 第 33 行要求语法错误带“the offending 0-based offset”，但没规定多个错误时报哪个。只有输入里同时有两处错误才会碰到，报出的位置不是最左边那个。

COUNTS: H=0 M=0 L=2
