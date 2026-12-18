## Verification
- Ran `PYTHONPATH=src python3 -m unittest discover -s tests -v` in `/tmp/opus-blind/c09`. Result: **PASS**. `Ran 29 tests in 0.009s`, `OK`, with no failures, errors or skips.
- The manifest lists `src/filter_dsl/__init__.py` as the only modified template file, and it is not read-only. No template files were deleted.

## Findings

### High
None.

### Medium
1. **Deep parenthesis nesting raises `RecursionError` instead of `FilterSyntaxError`** (`src/filter_dsl/parser.py:78`)
   - **Evidence**: Each `(` makes `_parse_unary` call `_parse_or`, which calls `_parse_and`, which calls `_parse_unary` again (`parser.py:59-84`). That is three Python stack frames per nesting level, and nothing limits the depth. Python's default recursion limit is about 1000 frames, so an input such as `"(" * 400` overflows the stack while parsing. It raises a bare `RecursionError`, which is not a `FilterError`. Chained `NOT` is handled with a loop (`parser.py:75-76`), so only parenthesis depth has this problem.
   - **Impact**: SPEC §3 says unclosed parentheses must raise a syntax error with an offset, and SPEC §1 requires all errors to share the common `FilterError` base. Very deeply nested or unclosed parentheses break both rules: callers get an unstructured crash with no offset. This only happens at pathological depth, which is why it is Medium rather than High.

### Low
1. **Ordering comparison passes `object` values to `operator.lt` and the other ordering functions without type narrowing** (`src/filter_dsl/evaluator.py:66`)
   - **Evidence**: `_ORDER[op](value, right)` receives `value: object`. The `_is_number` check returns a plain `bool`, not a `TypeGuard`, so a type checker cannot narrow the type. A checker would reject the argument types. The call also returns `Any` from a function annotated `-> bool`.
   - **Impact**: This is a minor internal type-safety gap. Runtime behavior is correct, but it falls short of SPEC's "accurate type annotations" goal under a strict type checker.
2. **Redundant `offset` alias for `position`** (`src/filter_dsl/errors.py:16-18`)
   - **Evidence**: `FilterSyntaxError` stores `position` and also exposes an `offset` property that just returns `self.position`. Both names are public, and the tests use both (`tests/test_syntax.py:63`, `tests/test_api.py:53`).
   - **Impact**: Two public names hold the same value. It is a zero-value passthrough that adds API surface without adding behavior.

COUNTS: H=0 M=1 L=2
