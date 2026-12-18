## Verification

- `PYTHONPATH=src python3 -m unittest discover -s tests -v` 通过，退出码为 0。25 个测试全部通过，用时 0.011 秒。

## Findings

### High

1. **比较结果可能破坏布尔返回值和短路逻辑** (`src/p3_filter_dsl/_evaluation.py:40`)
   - **Evidence**: `_equal` 和排序分支直接返回 Python 富比较的结果，布尔求值循环随后用 `== True` 或 `== False` 决定是否继续。静态推演中，若值为 `1` 的 `int` 子类在相等时返回真值 `2`，`x == 1` 会返回整数 `2`，而 `x == 1 AND bad > 0` 会跳过右侧并同样返回 `2`。排序分支也会传递这类非布尔结果。见 `src/p3_filter_dsl/_evaluation.py:40`、`:71`、`:90`。
   - **Impact**: 第 9 条要求 `AND` 在左侧为真时求值右侧。若 `bad` 为 `None`，上述表达式会漏掉第 6 条要求抛出的求值错误。

### Medium

None.

### Low

None.

COUNTS: H=1 M=0 L=0