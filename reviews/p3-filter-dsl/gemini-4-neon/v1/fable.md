## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v`: passed, `Ran 27 tests in 0.013s`, `OK`, exit code 0, with 0 failures and 0 errors.

## Findings

### High
None.

### Medium
None.

### Low
1. **Boolean layer is an explicit-stack state machine, not recursive descent** (`src/filter_dsl/parser.py:75`)
   - **Evidence**: `_parse_expression` (lines 75-132) parses `or_expr` / `and_expr` / `not_expr` / `primary` in one loop, using a mutable `_ExprFrame` stack (lines 28-35) with `not_count`, `and_left` and `or_left`. Only `comparison`, `field_ref`, the literal and the list have their own descent functions.
   - **Impact**: `SPEC.md` line 5 says the implementation "must use a … recursive descent parser". The resulting AST, precedence, associativity and error positions all match the grammar, so this is a non-behavioral discrepancy.

2. **Very long integer literal leaks a `ValueError` instead of a `FilterError`** (`src/filter_dsl/parser.py:178`)
   - **Evidence**: `int(token.value)` is called with no guard on any `NUMBER` token without a `.`. On Python 3.11+ the default integer string conversion limit is 4300 digits, so a grammar-valid literal such as `x == ` followed by 5000 digits raises a bare `ValueError` out of `parse()` and `compile_filter()`. This is inferred statically, not run.
   - **Impact**: `SPEC.md` defines `FilterError` as the base for all library errors, and callers catching it will miss this one. It is an extreme boundary that `SPEC.md` does not constrain.

COUNTS: H=0 M=0 L=2
