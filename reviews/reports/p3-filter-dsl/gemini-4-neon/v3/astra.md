## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -p "test_*.py"` — 24 个测试全部通过，耗时 0.011 秒，退出码 0。
- 已检查清单中的全部候选源码和测试，未发现违反只读文件或依赖限制的情况。以下问题均基于静态检查。

## Findings

### High
1. **超长整数字面量导致未捕获的 ValueError** (`src/filter_dsl/parser.py:155`)
   - **Evidence**: `lexer.py:124-125` 接受任意长度的数字串，解析器直接调用 `int(token.value)`。Python 3.11 默认限制十进制整数转换为 4300 位，因此 `x == ` 后接 4301 个 `9` 会触发 `ValueError`。
   - **Impact**: 违反 `SPEC.md:99,158` 的数字语法和整数转换要求。合法表达式无法解析，`parse()` 和 `compile_filter()` 都会泄漏库异常体系之外的错误。

### Medium
None.

### Low
1. **数字类型断言无法区分整数和浮点数** (`tests/test_filter_dsl.py:192-199`)
   - **Evidence**: 测试通过 `assertEqual` 比较 AST。Python 中 `Literal(21)` 和 `Literal(21.0)` 相等，因此即使解析器把所有整数都转换成浮点数，现有断言也无法发现。
   - **Impact**: 未充分验证 `SPEC.md:158` 要求的数字类型转换规则。

2. **缺少 OR 左侧为假时的正常返回值测试** (`tests/test_filter_dsl.py:473-485`)
   - **Evidence**: 已验证左侧为真时跳过右侧，以及左侧为假时传播右侧异常，但没有验证左侧为假、右侧正常返回真或假时的最终结果。
   - **Impact**: 无法发现执行了右侧却丢弃其返回值的回归，`SPEC.md:210` 的行为覆盖不完整。

3. **比较运算重复检查操作数和缺失字段** (`src/filter_dsl/evaluator.py:66-98`)
   - **Evidence**: 五个运算分支分别检查右侧节点类型和 `_MISSING`，其中四个分支重复相同的 `Literal` 校验。缺失字段的结果也可以统一由 `operator == "!="` 决定。
   - **Impact**: 同一行为规则分散在多个分支，增加后续修改时出现不一致的风险。

COUNTS: H=1 M=0 L=3