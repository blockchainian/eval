## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v`：16 个测试全部通过（`Ran 16 tests in 0.001s`，`OK`，退出码 0）。
- 清单核对：`SPEC.md`、`pyproject.toml`、`tests/__init__.py` 未改动；只有 `src/filter_dsl/__init__.py` 被修改，且规范要求它导出公共符号。

## Findings

### High
None.

### Medium
None.

### Low
None.

COUNTS: H=0 M=0 L=0
