## Verification
- 运行 `PYTHONPATH=src python3 -m unittest discover -s tests -p "test_*.py"`：通过，`Ran 54 tests in 0.018s`，`OK`，退出码 0。
- 清单核对：`SPEC.md`、`pyproject.toml`、`tests/__init__.py` 未被修改；`SPEC.md` 没有指定只读文件被改动或删除。

## Findings

### High
None.

### Medium
1. **深层嵌套的合法表达式会抛出 `RecursionError`，而不是 `FilterError`** (`src/filter_dsl/parser.py:76`)
   - **Evidence**: 解析器是没有深度保护的纯递归下降。每一层括号走 `_parse_disjunction` → `_parse_conjunction` → `_parse_negation` → `_parse_primary` 四个栈帧（`parser.py:56-89`），每个 `NOT` 让 `_parse_negation` 自递归一帧（`parser.py:77-79`）。按 Python 默认递归上限 1000 推算，大约 250 层嵌套括号或大约 1000 个连续 `NOT` 就会在 `compile_filter` 里抛出 `RecursionError`。`Negation.matches`（`src/filter_dsl/predicates.py:142-143`）求值时同样逐层递归。候选代码已经把另一处 Python 内部限制转换成了 `FilterSyntaxError`（`src/filter_dsl/lexer.py:136-140` 的超长整数），并为 5000 项的 `OR` 链写了测试（`tests/test_syntax.py:122-123`），但嵌套深度既没有处理也没有测试。本条是静态推断，按评审规则没有运行探针验证。
   - **Impact**: `SPEC.md` 要求错误统一归在公共基类之下，并允许不限层数的括号和链式 `NOT NOT`。语法合法的深层嵌套输入会以非 `FilterError` 的异常失败，只捕获 `FilterError` 的调用方会漏掉它。触发条件是极端嵌套，不属于常规或规格点名的边界输入，所以定为 Medium。

### Low
1. **`compile_filter` 是纯透传包装** (`src/filter_dsl/compiled_filter.py:32`)
   - **Evidence**: `compile_filter(expression)` 只执行 `return CompiledFilter(expression)`（`compiled_filter.py:32-34`），真正的编译发生在 `CompiledFilter.__post_init__`（`compiled_filter.py:20-21`）。两者都在 `src/filter_dsl/__init__.py:6-13` 公开导出，形成两个完全等价的编译入口。
   - **Impact**: 不影响行为。属于局部的多余封装，公共 API 多出一个没有附加逻辑的重复入口。

COUNTS: H=0 M=1 L=1
