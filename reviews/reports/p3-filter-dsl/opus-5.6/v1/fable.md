## Verification
- 在 `/private/tmp/opus56-reviews/p3-filter-dsl/code-fable` 下运行 `PYTHONPATH=src python3 -m unittest discover -s tests -p "test_*.py"`：通过，`Ran 51 tests in 0.003s`，`OK`，退出码 0。
- 清单核对：`modified_template_files` 只有 `src/filter_dsl/__init__.py`，`deleted_template_files` 为空；`SPEC.md` 没有指定只读文件，不构成违规。
- 其余结论全部来自静态阅读，没有运行任何额外脚本或探针。

## Findings

### High
None.

### Medium
1. **超长表达式触发未捕获的 `RecursionError`** (`src/filter_dsl/evaluator.py:63`)
   - **Evidence**: `evaluate` 对 `BinaryExpr` 和 `UnaryExpr` 逐层自递归，见 `src/filter_dsl/evaluator.py:61-66`。解析器用循环把 `a == 1 OR a == 2 OR …` 建成左深树，见 `src/filter_dsl/parser.py:46-58`，所以 N 项的平铺 `AND`/`OR` 链在求值时递归深度约为 N，与记录内容无关。Python 默认递归上限是 1000，约 1000 项的链可以解析成功，但 `matches` / `filter_records` 会抛 `RecursionError`。解析器同样受限：`_parse_not` 每个 `NOT` 占一帧，见 `src/filter_dsl/parser.py:60-63`；每层括号经 `_parse_or → _parse_and → _parse_not → _parse_primary` 占四帧，见 `src/filter_dsl/parser.py:65-70`，约 250 层括号即溢出。此项为静态推导，按评审规则未做运行验证。
   - **Impact**: `SPEC.md` 规定 `FilterError` 是所有库错误的基类，语法错误应抛 `ParseError`；这里抛出的 `RecursionError` 不属于该层级，调用方按 `except FilterError` 处理会漏掉。`SPEC.md` 没有规定深度上限，且要求递归下降解析，所以归为健壮性问题而非契约违规。程序生成的长 `OR` 链是最现实的触发场景。

### Low
None.

COUNTS: H=0 M=1 L=0
