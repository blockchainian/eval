## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -p "test_*.py"` → **pass**: `Ran 44 tests in 0.277s — OK` (Python 3.14.7).
- Everything else is from static inspection of all seven source files and three test files against `SPEC.md`; nothing else was run.
- Manifest check: only `src/filter_dsl/__init__.py` was modified from the template, and `SPEC.md` does not mark it read-only. No template files were deleted.

## Findings

### High
None.

### Medium
None.

### Low
1. **Unterminated strings are reported at the opening quote, not at end of input** (`src/filter_dsl/lexer.py:173`)
   - **Evidence**: Both unterminated paths raise `FilterSyntaxError("Unterminated string", offset)` with `offset` set to the opening quote (`lexer.py:172-173` when the scan reaches end of input, `lexer.py:181-182` for a dangling backslash). `x == 'abc` therefore reports offset 5 rather than 9. The tests lock this in at `tests/test_syntax.py:79-82`.
   - **Impact**: `SPEC.md` §1 says the offset equals the input length "when the error occurs at end of input", while §2 only says unterminated strings error "at the relevant offset". The opening quote is a defensible reading, so this is a boundary ambiguity rather than a proven violation. A consumer expecting `offset == len(input)` for this case would see a different value.

2. **Integer literals beyond the interpreter's digit limit are rejected as syntax errors** (`src/filter_dsl/lexer.py:151`)
   - **Evidence**: `_convert_integer` (`lexer.py:151-156`) turns the `ValueError` from `int()` into `FilterSyntaxError("Integer literal has too many digits", offset)`. The limit is CPython's int-string conversion cap (4300 digits by default, configurable per environment). The float path (`lexer.py:148`) has no such guard, so an equally long literal with a decimal point is accepted. The rejection is asserted at `tests/test_syntax.py:122-123`.
   - **Impact**: `SPEC.md` §2 defines numeric literals as "one or more integer digits" with no length bound, so a grammatically valid literal is rejected, and whether it compiles depends on interpreter configuration. This only affects unrealistic inputs and fails cleanly with the library's own error type.

COUNTS: H=0 M=0 L=2
