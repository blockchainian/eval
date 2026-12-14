## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v`:25 个测试全部通过(`Ran 25 tests in 0.009s`,`OK`),没有失败、错误或跳过。

## Findings

### High
None.

### Medium
None.

### Low
1. **实现放在新包里,模板包 `filter_dsl` 仍是空占位** (`src/filter_dsl/__init__.py:1`)
   - **Evidence**: 模板文件 `src/filter_dsl/__init__.py` 只有一行 `# Implement according to SPEC.md`,manifest 显示它未被修改。候选把全部实现放进新增的 `src/p3_filter_dsl/`(入口在 `src/p3_filter_dsl/__init__.py:3-13`),测试也只导入 `p3_filter_dsl`(`tests/test_syntax.py:3`、`tests/test_evaluation.py:6`)。
   - **Impact**: `import filter_dsl` 得到的是空模块,仓库里留下一个没用的占位包。`SPEC.md` 没有规定导入包名,所以只算 Low;如果使用方按模板包名导入,公共 API 就完全拿不到。

COUNTS: H=0 M=0 L=1
