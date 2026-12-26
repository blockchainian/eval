## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` → **pass**: `Ran 76 tests in 0.680s`, `OK`, exit code 0.
- Manifest check: no read-only file is modified or deleted; only `src/filter_dsl/__init__.py` changed from the template, as pure re-exports.

## Findings

### High
None.

### Medium
None.

### Low
1. **`compile_filter` is a pure passthrough over the public constructor** (`src/filter_dsl/compiled_filter.py:32`)
   - **Evidence**: `compile_filter(expression)` only does `return CompiledFilter(expression)`. `CompiledFilter` is itself exported in `__all__` and already parses in `__post_init__` (`compiled_filter.py:20-21`), so the package exposes two equivalent compile entry points.
   - **Impact**: No behavioral effect. It is a zero-value forwarding wrapper that duplicates the public API surface.

2. **Unreachable branch and throw-away placeholder values** (`src/filter_dsl/lexer.py:85`, `src/filter_dsl/parser.py:80`)
   - **Evidence**: `_WHITESPACE` is `[ \t\n\r]*`, which always matches, so the `else offset` arm in `_skip_whitespace` (`lexer.py:83-85`) can never run. In `parser.py:80` the reserved jump slot is built as `SkipRightOperand(kind is TokenKind.OR, skip_position + 1)`, but both fields are always overwritten at `parser.py:96-99`, which repeats the `kind is TokenKind.OR` derivation.
   - **Impact**: No behavioral effect. This is localized dead code and minor avoidable duplication of the short-circuit polarity logic.

COUNTS: H=0 M=0 L=2
