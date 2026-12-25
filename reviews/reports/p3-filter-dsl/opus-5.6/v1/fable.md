## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` → `Ran 65 tests in 1.896s`, `OK`, exit code 0; no failures, errors or skips.

## Findings

### High
None.

### Medium
None.

### Low
1. **`_run_rule` 用 `Any` 绕过了类型检查** (`src/filter_dsl/parser.py:51`)
   - **Evidence**: `parsed_expr: Any = None` 同时充当“尚未启动的 `None`”和“已解析的 `Expr`”，第 63 行直接返回，类型检查器无法验证返回值类型。
   - **Impact**: 内部类型安全缺口，运行行为和公开 API 标注均正确。

COUNTS: H=0 M=0 L=1
