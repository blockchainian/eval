## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` — 68 个测试全部通过，耗时 1.221 秒，退出码 0。

## Findings

### High
None.

### Medium
None.

### Low
1. **测试无法区分左右结合** (`tests/test_grammar.py:51`)
   - **Evidence**: 同运算符链仅验证布尔结果与短路结果，左右结合表现相同。
   - **Impact**: 无法发现结合方向改反的回归。

2. **排序比较绕过静态类型检查** (`src/filter_dsl/comparisons.py:79`)
   - **Evidence**: `_compare_order` 参数声明为 `object`，四处使用 `type: ignore[operator]`。
   - **Impact**: 内部静态类型安全缺口。

3. **符号定义重复维护** (`src/filter_dsl/lexer.py:48`)
   - **Evidence**: `_SYMBOL` 正则与 `_SYMBOL_KINDS` 字典分别列出同一组运算符与标点。
   - **Impact**: 两处定义增加同步维护成本。

COUNTS: H=0 M=0 L=3
