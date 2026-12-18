## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v`: **PASS** (`Ran 135 tests in 0.003s`, `OK`).

## Findings

### High
None.

### Medium
None.

### Low
1. **Untested `FilterError` base-class hierarchy and top-level package exports** (`tests/test_compiled.py:5-6`)
   - **Evidence**: Across all four test files (`tests/test_compiled.py:5-6`, `tests/test_lexer.py:5-7`, `tests/test_parser.py:5-7`, `tests/test_evaluator.py:5-7`), tests import only from internal submodules (`filter_dsl.compiled`, `filter_dsl.errors`, `filter_dsl.lexer`, `filter_dsl.parser`, `filter_dsl.evaluator`) rather than the top-level `filter_dsl` package (`src/filter_dsl/__init__.py`). No test asserts that `FilterSyntaxError` and `FilterEvaluationError` subclass `FilterError`, nor exercises `FilterSyntaxError.__str__`.
   - **Impact**: Leaves a minor test gap against `SPEC.md` Behavioral Requirement 1 ("Report structured exceptions under a common base filter error") and the modified public package entry point `src/filter_dsl/__init__.py`; regressions in exception inheritance or top-level re-exports would go undetected.

COUNTS: H=0 M=0 L=1
