# Calibrated Review Summary — `p3-filter-dsl-hl` / `opus-5.6` / `v3`

- **Astra (high)**: H=0, M=0, L=3
- **Fable (high)**: H=0, M=0, L=2
- **Calibrated**: **H=0, M=0, L=4**

## Findings

### High
None.

### Medium
None.

### Low
1. **内部类型标注缺口** (`src/filter_dsl/comparisons.py:79`, `src/filter_dsl/errors.py:7`) — Astra L2 + Fable L1。`_compare_order` 使用 4 处 `# type: ignore[operator]`；`FilterError` 声明 `message: str` 但基类未在构造器中赋值。
2. **结合性测试未区分左右结合** (`tests/test_grammar.py:51`) — Astra L1。同运算符链只验证布尔与短路结果，无法捕获结合方向回归。
3. **符号表重复定义** (`src/filter_dsl/lexer.py:48`) — Astra L3。`_SYMBOL` 正则与 `_SYMBOL_KINDS` 字典重复列出同一组运算符与标点。
4. **不可达防御分支** (`src/filter_dsl/parser.py:78`, `src/filter_dsl/lexer.py:97,151`) — Fable L2。解析结果 `None` 过滤和两处恒真/恒匹配条件属于死代码。

COUNTS: H=0 M=0 L=4
