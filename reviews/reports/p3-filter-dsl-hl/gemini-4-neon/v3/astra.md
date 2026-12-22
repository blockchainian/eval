## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -p "test_*.py"` — 54 个测试全部通过，耗时 0.011 秒，退出码 0。

## Findings

### High
1. **合法的超长整数会抛出未处理的 ValueError** (`src/filter_dsl/lexer.py:146`)
   - **Evidence**: `_scan_number` 直接调用 `int(lexeme)`。Python 3.11 默认限制十进制整数转换最多 4300 位，因此 `x == ` 后接 4301 个 `9` 会触发 `ValueError`。
   - **Impact**: `SPEC.md:26` 没有限制整数位数。合法表达式无法编译，且异常绕过了 `SPEC.md:17-19` 规定的错误体系。

### Medium
None.

### Low
1. **未闭合字符串的报错位置存在偏差** (`src/filter_dsl/lexer.py:108`)
   - **Evidence**: 第 108、120 行均返回开引号的位置。`tests/test_lexer.py:59-72` 也固定了这一行为。例如 `name == "alice` 返回 8，输入结束位置为 14。
   - **Impact**: `SPEC.md:18` 要求在输入结束时发生的错误使用输入长度。第 25 行对未闭合字符串仅要求相关位置，存在一定解释空间，但当前诊断与其他未闭合结构的处理不一致。

2. **缺少 OR 右侧成功求值的结果断言** (`tests/test_evaluator.py:193`)
   - **Evidence**: 第 193–205 行覆盖了左侧为真时跳过右侧、左侧为假时右侧抛错。`tests/test_parser.py:20` 和 `tests/test_lexer.py:13-19` 的 OR 左侧也都为真。
   - **Impact**: 未验证左侧为假、右侧为真时整个表达式返回真。即使实现求值了右侧却丢弃其结果，现有测试仍可能全部通过。

3. **字段解析存在不可达的重复检查** (`src/filter_dsl/parser.py:70`)
   - **Evidence**: 唯一调用路径在第 182–183 行已确认当前 token 为 `IDENT`，随后经第 126 行进入 `_parse_field_path`，期间游标没有移动。第 70–71 行的异常分支无法触发。
   - **Impact**: 重复维护同一前置条件，增加无效分支，没有额外的错误处理价值。

COUNTS: H=1 M=0 L=3