## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -p "test_*.py"` → **pass**: `Ran 47 tests in 0.296s — OK` (0 failures, 0 errors).
- Everything else is from static inspection of `SPEC.md`, the manifest, all six `src/filter_dsl/*.py` files and `tests/test_filter_dsl.py`. `SPEC.md` designates no read-only files, so the modified `src/filter_dsl/__init__.py` is not a violation; it exports the 18 required names.
- I found no High or Medium defects. Lexer, parser and evaluator match every behavioral requirement I traced, and the tests cover every category in the spec's Testing Requirements with exact error positions.
- I considered the generator trampoline in `parser.py:40-62` and the explicit operator stack in `evaluator.py:45-79` as possible unnecessary complexity and did not count them. They keep the one-function-per-rule recursive-descent structure, and they stop deeply nested input from raising `RecursionError`.

## Findings

### High
None.

### Medium
None.

### Low
1. **Lexically valid long integer literals are rejected with `ParseError`** (`src/filter_dsl/parser.py:196`)
   - **Evidence**: `_convert_number` (lines 196-204) calls `int(token.value)` and turns the `ValueError` from CPython's integer-string digit limit (default 4300 digits) into `ParseError("Integer literal has too many digits", ...)`. The test at `tests/test_filter_dsl.py:325-328` locks this in. The cutoff also follows the process-wide `sys.set_int_max_str_digits()` / `PYTHONINTMAXSTRDIGITS` setting, so the same source can parse in one process and fail in another.
   - **Impact**: `SPEC.md` defines a NUMBER as "one or more digits" with no upper bound and says to "convert to `int` if no `.` in token text"; `ParseError` is reserved for syntax errors. An integer literal over the limit is valid DSL but is rejected. This only affects pathological input, and it is better than leaking a raw `ValueError`.

2. **`evaluate` silently misreads hand-built AST nodes with out-of-contract operators** (`src/filter_dsl/evaluator.py:73`)
   - **Evidence**: The evaluator never validates operator strings.
     - Line 73 (`short_circuit_result = waiting_operator.operator == "OR"`) treats every `BinaryExpr` whose operator is not exactly `"OR"` as AND. A hand-built `BinaryExpr("or", a, b)` evaluates with AND semantics.
     - Lines 58-61 and 69-71 treat any `UnaryExpr` as NOT, whatever its operator.
     - Lines 87-88 choose membership from the RHS type, so `ComparisonExpr(f, "==", ListLiteral(...))` evaluates as `in`.
     - Line 85 returns `False` for an unknown comparison operator on a missing field, while the same operator on a present field raises `EvalError` (lines 135-139 or 151).
   - **Impact**: `evaluate(expr, record)` is public and the AST dataclasses do not validate `operator`, so a caller who builds nodes by hand gets a wrong boolean instead of an `EvalError`. ASTs produced by `parse()` are unaffected, and `SPEC.md` does not define behavior for invalid operator strings, so this is a type-safety gap, not a contract violation.

COUNTS: H=0 M=0 L=2
