The implementation otherwise satisfies the specified parsing, evaluation, and immutable filter requirements. `PYTHONPATH=src python3 -m unittest discover -s tests -v` ran 256 tests in 0.008s: OK (256 passed, 0 failed). The passing tests currently encode the unterminated-string offset issue.

Review comment:

- [P3] Report the end-of-input offset for unterminated strings — /tmp/review-v1/ws/p3-filter-dsl-hl/opus-5.5/src/filter_dsl/lexer.py:155-163
  Both EOF branches in `_read_string` report the opening quote's offset rather than the input length. For example, `x == "abc` reports position 5 instead of 9, even though the missing closing quote is detected at EOF. This conflicts with the EOF offset contract in SPEC.md §1. Use `len(self._source)` for both branches and update the corresponding expectations in `tests/test_lexer.py:365–382`.