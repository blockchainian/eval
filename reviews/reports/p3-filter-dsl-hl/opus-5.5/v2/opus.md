## Verification
- Ran `PYTHONPATH=src python3 -m unittest discover -s tests -v` in `/tmp/opus-blind/c11`: **PASS**, `Ran 135 tests in 0.003s`, `OK`, with no failures or errors.
- Per the manifest, the only template file the candidate changed is `src/filter_dsl/__init__.py`. No read-only file was modified or deleted.

## Findings

### High
None.

### Medium
None.

### Low
1. **Unterminated-string error offset points at the opening quote, not at end of input** (`src/filter_dsl/lexer.py:145`)
   - **Evidence**: `_read_string` keeps scanning until the input runs out, then runs `raise FilterSyntaxError("unterminated string literal", start)`. `start` is the offset of the opening quote. A dangling backslash at the end (`"abc\`) follows the same path through `break` at line 135. The tests lock this in (`tests/test_lexer.py:311-322`, `test_unterminated_string_points_at_open_quote`).
   - **Impact**: SPEC §1 says the offset should equal "the input length when the error occurs at end of input." §2 only says unterminated strings fail "at the relevant offset." The candidate's choice of the opening quote is defensible, but the spec doesn't pin it down. A consumer reading §1 literally would expect `len(source)` for an unterminated string. This is a diagnostic ambiguity only: the error type and the rejection itself are correct.

COUNTS: H=0 M=0 L=1
