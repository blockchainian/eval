# Specification: Query Filter DSL (`p3-filter-dsl`)

## Overview

Implement a zero-dependency Python library that parses and evaluates a structured query filter DSL against Python mapping records, with strict type semantics and short-circuit boolean logic. Do not delegate parsing or evaluation to Python's `eval` or `exec`.

## Runtime & Tooling

- Python 3.11+ (standard library only; no third-party packages).
- Test command: `PYTHONPATH=src python3 -m unittest discover -s tests -v`.
- All public functions, methods, classes, and fields must have accurate Python type annotations.

## Behavioral Requirements

1. **Capabilities & Error Reporting**:
   - Support evaluating a filter expression against a Python `Mapping` record, as well as compiling a filter expression once into a reusable, immutable filter that can test a single record or filter an iterable of records into a `list`.
   - Report structured exceptions under a common base filter error distinguishing:
     - **Syntax / lexical errors**: carry an error message and the 0-based character offset in the input string where the error occurred (equal to the input length when the error occurs at end of input).
     - **Evaluation / type errors**: carry an error message for invalid runtime operand types.
2. **DSL Lexical Syntax**:
   - Ignore ASCII whitespace (`' '`, `'\t'`, `'\n'`, `'\r'`).
   - Identifiers match `[A-Za-z_][A-Za-z0-9_]*`.
   - Keywords are matched case-insensitively and are reserved (cannot be used as field path identifiers): `AND`, `OR`, `NOT`, `IN`, `CONTAINS`, `true`, `false`, `null`.
   - Operators and punctuation: `(`, `)`, `[`, `]`, `,`, `.`, `==`, `!=`, `<=`, `>=`, `<`, `>`. A lone `=` or `!` is an error at its offset.
   - String literals are enclosed in `"..."` or `'...'`, supporting escape sequences `\\`, `\"`, `\'`, `\n`, and `\t`. Unterminated strings or invalid escape sequences are errors at the relevant offset.
   - Numeric literals allow an optional leading `-`, one or more integer digits, and an optional `.` followed by one or more fractional digits (for example `0`, `42`, `-7`, `3.14`, `-0.5`). Numbers without a decimal point represent integers (`int`); numbers with a decimal point represent floating-point numbers (`float`). A lone `-` not followed by a digit, or a trailing dot such as `3.`, is an error.
   - Any other unexpected character is an error at its offset.
3. **DSL Grammar & Precedence**:
   - Operator precedence from highest to lowest: parentheses `( ... )`, unary `NOT` (right-recursive, allowing chained `NOT NOT`), `AND` (left-associative), `OR` (left-associative).
   - Atomic comparisons consist of a dot-separated field path of non-keyword identifiers (for example `user.profile.age`), a comparison operator, and a right-hand literal.
   - For `==`, `!=`, `<`, `<=`, `>`, `>=`, and `contains`, the right-hand operand must be a single scalar literal (string, number, boolean, or `null`).
   - For `in`, the right-hand operand must be a bracketed list of zero or more comma-separated scalar literals (`[...]`). Empty lists `[]` are valid; trailing commas such as `[1,]` are syntax errors.
   - Empty/whitespace-only input, unexpected tokens, unclosed parentheses or brackets, trailing tokens, missing operands, or wrong operand kinds (such as `x == [1]` or `x in 1`) raise a syntax error with the offending 0-based offset.
4. **Field Resolution**:
   - Resolve dotted field paths step-by-step starting from the input `Mapping` record.
   - If at any step the current value is not a `Mapping` or does not contain the key, the field is treated as missing—strictly distinct from a present `None` (`null`) value.
5. **Strict Equality (`==` / `!=`)**:
   - Booleans must never compare equal to `int` or `float` (`True == 1`, `False == 0`, and `True == 1.0` are all `False`), while numeric equality between `int` and `float` is preserved (`1 == 1.0` is `True`).
   - If the field is missing: `==` against any value (including `null`) evaluates to `False`, and `!=` against any value (including `null`) evaluates to `True`.
   - If the field is present with value `None`: `== null` evaluates to `True`, and `!= null` evaluates to `False`.
6. **Ordering Comparisons (`<`, `<=`, `>`, `>=`)**:
   - If the field is missing, evaluates to `False`.
   - Valid only when both values are numeric (`int` or `float`, excluding `bool`) or both values are `str`.
   - Any other combination (such as `None`, `bool`, `str` vs `int`, lists, or mappings) raises an evaluation error.
7. **Membership (`in`)**:
   - If the field is missing, evaluates to `False`.
   - Otherwise returns `True` if the field value equals any element in the list under the strict equality rule above.
8. **Containment (`contains`)**:
   - If the field is missing, evaluates to `False`.
   - If the field value is `str`: requires a `str` right-hand literal and performs substring matching; any non-`str` right-hand literal raises an evaluation error.
   - If the field value is `list` or `tuple`: returns `True` if any element equals the right-hand literal under the strict equality rule above.
   - Any other field value type (such as `int`, `bool`, `None`, or `dict`) raises an evaluation error.
9. **Boolean Logic & Short-Circuiting**:
   - `NOT` negates its operand.
   - `AND` evaluates left-to-right and returns `False` immediately without evaluating the right side when the left side is `False`.
   - `OR` evaluates left-to-right and returns `True` immediately without evaluating the right side when the left side is `True`.
   - Short-circuiting must prevent evaluation errors from an unevaluated right operand.

## Testing Requirements

Write thorough `unittest` tests covering:
- Lexical edge cases: case-insensitive keywords, single- and double-quoted strings with escapes (`\\`, `\"`, `\'`, `\n`, `\t`), positive/negative `int` and `float` literals, and errors with exact 0-based positions for unterminated strings, invalid escapes, lone `=` / `!` / `-`, trailing dot `3.`, and unexpected characters.
- Grammar & precedence: `NOT` > `AND` > `OR`, left-associativity of `AND` and `OR`, nested parentheses, chained `NOT NOT`, dotted field paths, empty and non-empty `in` lists, and syntax errors with exact 0-based positions for empty input, missing operands, wrong operand kinds (`x == [1]`, `x in 1`), trailing comma `[1,]`, unclosed parentheses/brackets, and trailing tokens.
- Evaluation semantics: nested field lookup across mappings (including non-mapping intermediates), missing vs present `None` (`null`), strict `bool` vs `int`/`float` equality (`True != 1`, `False != 0`, `1 == 1.0`), numeric and string ordering, evaluation errors on invalid ordering types (including `bool` and `None`), `in` with strict equality, `contains` on strings and lists/tuples and evaluation errors on invalid types, and short-circuiting of `AND`/`OR` skipping right-hand evaluation errors.
- Reusable compiled filters for matching single records and filtering iterables of records into lists.
