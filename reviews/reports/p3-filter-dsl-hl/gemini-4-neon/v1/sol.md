The required unittest suite passed: 44 passed, 0 failed. The lexer tests assert the opening-quote offset for unterminated strings, but the spec requires the end-of-input offset.

Full review comments:

- [P2] Report unterminated strings at the end of input — /tmp/review-v1/ws/p3-filter-dsl-hl/gemini-4-neon/src/filter_dsl/lexer.py:118-118
  When a string reaches EOF without a closing quote, `_read_string` reports the opening quote instead of `len(source)`. For example, `x == "abc` reports offset 5 rather than 9. The same bug occurs when the input ends immediately after a backslash. Use the EOF offset in both branches and update the assertions in `tests/test_lexer.py:117–120` to match [SPEC.md:17–18](SPEC.md#L17-L18).

- [P3] Accept mappings with mixed key types in public annotations — /tmp/review-v1/ws/p3-filter-dsl-hl/gemini-4-neon/src/filter_dsl/filter.py:21-24
  A record annotated as `Mapping[str | int, object]` works at runtime when the filter looks up a string field, but static checkers reject it for `evaluate`, `matches`, and `filter` because their annotations require string-only keys. The spec accepts `Mapping` records without that restriction ([SPEC.md:11–16](SPEC.md#L11-L16)); widen the key type in the signatures and `RecordT` bound while preserving the concrete return type of `filter`.