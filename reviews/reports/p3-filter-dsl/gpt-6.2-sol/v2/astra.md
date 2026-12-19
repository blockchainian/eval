The implementation satisfies the specified behavior. `PYTHONPATH=src python3 -m unittest discover -s tests -v` passed all 18 tests with zero failures or errors. The only finding is a minor precedence coverage gap. COUNTS: H=0 M=0 L=1

Review comment:

- [P3] Test that NOT binds more tightly than AND — /tmp/eval-nonhl-v2/rev/p3-filter-dsl/gpt-6.2-sol/astra/tests/test_filter_dsl.py:99-102
  The precedence cases verify that both `NOT` and `AND` bind more tightly than `OR`, but neither distinguishes `NOT a==1 AND b==1` from `NOT (a==1 AND b==1)`. A parser that incorrectly gives `AND` higher precedence than `NOT` would pass the current suite. Add an unparenthesized case asserting that the left operand of `AND` is the negated comparison, as required by `SPEC.md`.