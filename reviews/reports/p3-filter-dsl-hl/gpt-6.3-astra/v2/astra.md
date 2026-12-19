PYTHONPATH=src python3 -m unittest discover -s tests -v passed all 16 tests with zero failures or errors. The implementation satisfies the specified behavior; only a minor immutability test coverage gap was identified. COUNTS: H=0 M=0 L=1

Review comment:

- [P3] Test immutability by assigning to the expression field — /tmp/eval-all-reviews/ws/p3-filter-dsl-hl/gpt-6.3-astra/astra/tests/test_evaluation.py:95-96
  The immutability assertion attempts to overwrite `matches`, which is a method rather than a dataclass field. Because `CompiledFilter` uses `slots=True`, this assignment would still fail if `frozen=True` were removed, allowing a regression in the required immutability guarantee to pass unnoticed. Assert that assigning a different string to `compiled.expression` raises an exception instead.