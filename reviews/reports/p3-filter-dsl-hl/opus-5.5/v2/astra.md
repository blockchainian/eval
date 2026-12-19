The implementation satisfies the specified DSL behavior. `PYTHONPATH=src python3 -m unittest discover -s tests -v` passed all 135 tests. The only finding is a non-blocking test annotation mismatch. COUNTS: H=0 M=0 L=1

Review comment:

- [P3] Use Scalar for parser test operand annotations — tests/test_parser.py:36-36
  The `cases` annotation declares each expected operand as `object`, but line 49 passes it to `Comparison`, whose `operand` field accepts only `Scalar | tuple[Scalar, ...]`. This produces a static argument-type mismatch despite every fixture being a valid scalar. Import and use `Scalar` instead of `object` to preserve type checking for these fixtures.
