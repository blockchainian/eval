Unterminated strings report the wrong EOF offset, and the public annotations reject valid mixed-key mappings. The requested unittest suite passed: Ran 256 tests in 0.013s — OK.

Full review comments:

- [P2] Report EOF for unterminated string literals — /tmp/review-v1/ws/p3-filter-dsl-hl/opus-5.5/src/filter_dsl/lexer.py:155-163
  For `a == "abc`, the lexer reports offset 5 (the opening quote) instead of 9 (the end of input). The opening quote is valid; the error occurs when the lexer reaches EOF without a closing quote. Both EOF branches in `_read_string` return the opening offset, and `tests/test_lexer.py:365–382` enforces that behavior. Update both branches and their tests to use the input length, as required by [SPEC.md:18](SPEC.md#L18).

- [P3] Accept mixed-key mappings in public type annotations — /tmp/review-v1/ws/p3-filter-dsl-hl/opus-5.5/src/filter_dsl/compiled.py:21-25
  A record typed as `dict[str | int, object]` can contain both a DSL field such as `age` and integer-keyed metadata. It works at runtime, but the `Mapping[str, object]` annotations reject it in `matches` and `evaluate`, and the `RecordT` bound rejects it in `filter`. Broaden the key type while preserving `filter`’s concrete record return type, per the accurate-annotation and general `Mapping` requirements in [SPEC.md:11–16](SPEC.md#L11-L16).