## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v`：135 个测试全部通过（`Ran 135 tests in 0.003s`，`OK`，退出码 0）。
- 我把测试输出重定向到了工作区上一级的临时文件 `../1e20ff9f9b_out.txt`，读完已删除；没有读取工作区外的其他文件。
- manifest 里只有 `src/filter_dsl/__init__.py` 是被修改的模板文件，`SPEC.md` 没有把任何文件标为只读，所以不存在只读违规。

## Findings

### High
None.

### Medium
1. **语法合法的超大输入会抛出非 `FilterError` 的内置异常** (`src/filter_dsl/evaluator.py:19`)
   - **Evidence**: 以下结论来自静态推断，按规则没有运行验证。
     - `evaluate_expression`（`evaluator.py:19-29`）对左结合的 `And`/`Or` 逐层递归。约 1000 个子句的 `a == 1 OR a == 2 OR ...` 能解析成功（`parser.py:57-69` 是循环），但求值时会触发 `RecursionError`。
     - 解析器的 `read_not`/`read_primary`（`parser.py:71-85`）也是递归，每层括号占 4 个栈帧，约 250 层嵌套括号或约 1000 个连续 `NOT` 同样触发 `RecursionError`。
     - `lexer.py:167` 直接调用 `int(text)`，超过 4300 位的整数字面量会抛 `ValueError`（Python 3.11+ 的整数字符串位数上限）。
   - **Impact**: `SPEC.md` 要求 1 规定错误都归在公共基类之下。这些输入符合语法，却让调用方 `except FilterError` 接不住，表现为未处理的崩溃。它只在机器生成的超长过滤器上出现，规格没有约定大小上限，所以定为 M 而不是 H。

### Low
1. **输入末尾的词法错误报的是 token 起点，不是输入长度** (`src/filter_dsl/lexer.py:145`)
   - **Evidence**: 三处都在输入末尾才发现错误，但报的是起点偏移。
     - 未闭合字符串报开引号位置（`lexer.py:145`），`"abc` 得到 0 而不是 4。
     - 结尾小数点报点的位置（`lexer.py:164`），`3.` 得到 1 而不是 2。
     - 结尾的单独 `-` 报 `-` 的位置（`lexer.py:155`）。
     - 测试把这个选择固定下来了（`tests/test_lexer.py:311-341`）。
   - **Impact**: `SPEC.md` 要求 1 写明“错误发生在输入末尾时偏移等于输入长度”，要求 2 只说“相关偏移”。两种读法都说得通，属于规格没约束死的边界歧义；按严格读法这些偏移是错的。

2. **先整体分词再解析，靠后的词法错误会盖住靠前的语法错误** (`src/filter_dsl/parser.py:25`)
   - **Evidence**: `parse` 先执行 `tokenize(source)` 处理完整个输入，再开始语法分析。`x == [1] @` 报的是 `@` 的偏移 9，而不是错误操作数 `[` 的偏移 5；`) == "abc` 报 5 而不是 0。`tests/test_lexer.py:349` 的 `test_first_error_wins` 只覆盖了两个都是词法错误的情况。
   - **Impact**: `SPEC.md` 要求 3 要报“出错处的偏移”。同一输入有多个错误时报的不是最靠前的那个，规格没有明确多错误时的顺序，属于轻微诊断偏差。

3. **`in` 的操作数类型只靠 `assert` 保证** (`src/filter_dsl/evaluator.py:56`)
   - **Evidence**: `Comparison.operand` 的类型是 `Scalar | tuple[Scalar, ...]`（`nodes.py:32`），运算符和操作数形状的对应关系没有体现在类型里。求值时用 `assert isinstance(operand, tuple)` 收窄类型，`_contains` 和排序比较则直接把这个联合类型当标量用（`evaluator.py:59-63`）。`Comparison`、`Operator` 又通过 `__init__.py:5` 公开导出。
   - **Impact**: 经 `parse` 得到的节点不受影响。手工构造的 `Comparison(("x",), Operator.IN, 1)` 会抛 `AssertionError`，在 `-O` 下变成 `TypeError`，都不是 `FilterError`。这是轻微的内部类型安全缺口。

4. **没有测试覆盖公共基类和包级导出** (`tests/test_compiled.py:5`)
   - **Evidence**: 四个测试文件都从子模块导入（如 `filter_dsl.compiled`、`filter_dsl.errors`）。没有任何测试断言 `FilterSyntaxError`、`FilterEvaluationError` 是 `FilterError` 的子类，也没有测试用 `from filter_dsl import ...` 走 `__init__.py` 的导出。
   - **Impact**: `SPEC.md` 要求 1 的“公共基类过滤器错误”和对外入口没有回归保护。其余测试要求覆盖充分，所以只算次要的测试缺口。

COUNTS: H=0 M=1 L=4
