The public annotations reject some valid mappings, and scalar comparisons can return a non-`bool` result. The required unittest command passed: `Ran 26 tests in 0.003s`, `OK`.

Full review comments:

- [P3] Accept mappings with non-string keys in the public annotations — /tmp/review-v1/ws/p3-filter-dsl-hl/gpt-6.3-astra/src/filter_dsl/expressions.py:9-9
  `Record = Mapping[str, object]` makes type checkers reject mixed-key mappings such as `{1: "metadata", "age": 21}`, even though `evaluate("age >= 18", record)` can resolve the field normally. Widen the key annotation so `evaluate`, `matches`, and `filter` accept the mappings supported by the runtime ([SPEC.md:34–36](SPEC.md#L34-L36)).

- [P3] Return Python booleans from scalar comparisons — /tmp/review-v1/ws/p3-filter-dsl-hl/gpt-6.3-astra/src/filter_dsl/expressions.py:17-20
  For a record containing a NumPy `float64`, a standalone `x == 1` can return a `numpy.bool_` rather than the `bool` promised by `evaluate()` and `matches()`, while the same comparison inside an `AND` returns a Python `bool`. Ordering has the same issue at `src/filter_dsl/expressions.py:65`. Normalize scalar comparison results so the return type does not depend on whether the comparison appears inside a boolean expression ([SPEC.md:11](SPEC.md#L11)).