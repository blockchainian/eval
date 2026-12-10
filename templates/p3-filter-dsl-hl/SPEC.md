# Specification: Query Filter DSL Parser & Evaluator (`p3-filter-dsl`)

## Overview

Implement a zero-dependency Python library that lexes, parses, and evaluates a structured query filter DSL against Python mapping records. The implementation must use a hand-written lexer, a recursive descent parser producing an immutable syntax tree, and an evaluator with strict typing and short-circuit boolean logic.

Design the module layout, public API, AST/token representations, and exception hierarchy yourself so the library is clean, ergonomic, and idiomatic Python.

## Runtime & Tooling

- Python 3.11+ (standard library only; no third-party packages).
- Test command: `PYTHONPATH=src python3 -m unittest discover -s tests -v`
- All public functions, methods, classes, and fields must have accurate Python type annotations.

## Behavioral Requirements

1. **Capabilities & Error Model**:
   - Provide lexing (source string to token sequence), parsing (source string to an immutable AST), direct evaluation of a parsed expression against a Python `Mapping` record, and reusable compiled filters that preserve the original source and AST and can test a single record or filter an iterable of records.
   - Define a structured exception hierarchy under a common base filter exception with distinct error types for:
     - **Lexical errors**: include an error message and the 0-based character offset in the source string.
     - **Parse/syntax errors**: include an error message and the 0-based character offset of the offending token.
     - **Evaluation errors**: include an error message for runtime type mismatches.
2. **Lexical Rules**:
   - Skip ASCII whitespace (`' '`, `'\t'`, `'\n'`, `'\r'`).
   - Identifiers match `[A-Za-z_][A-Za-z0-9_]*`.
   - Keywords are matched case-insensitively when scanning identifiers: `AND`, `OR`, `NOT`, `IN`, `CONTAINS`, `true`, `false`, `null`.
   - Operators and punctuation: `(`, `)`, `[`, `]`, `,`, `.`, `==`, `!=`, `<=`, `>=`, `<`, `>`. A lone `=` or `!` raises a lexical error at its offset.
   - Strings are enclosed in either `"..."` or `'...'`, supporting escape sequences `\\`, `\"`, `\'`, `\n`, and `\t`. Unescaped content (without quotes) is stored, with token position at the opening quote. Unterminated strings or invalid escape sequences raise a lexical error at the relevant offset.
   - Numbers allow an optional leading `-`, one or more integer digits, and an optional `.` followed by one or more fractional digits (e.g., `0`, `42`, `-7`, `3.14`, `-0.5`). Numbers without a decimal point parse as `int`; numbers with a decimal point parse as `float`. A lone `-` not followed by a digit, or a trailing dot such as `3.`, raises a lexical error.
   - Any other unexpected character raises a lexical error at its offset.
3. **Grammar & Parsing**:
   - Operator precedence from highest to lowest: parentheses `( ... )`, unary `NOT` (right-recursive, allowing chained `NOT NOT`), `AND` (left-associative), `OR` (left-associative).
   - Atomic predicates have the form `<field_path> <operator> <rhs>`, where `<field_path>` is a dot-separated sequence of identifiers (e.g. `user.profile.age`).
   - For `==`, `!=`, `<`, `<=`, `>`, `>=`, and `contains`, the right-hand side must be a single scalar literal (string, number, boolean, or `null`).
   - For `in`, the right-hand side must be a bracketed list of zero or more comma-separated scalar literals (`[...]`). Empty lists `[]` are valid; trailing commas such as `[1,]` are syntax errors.
   - Normalize keyword operators consistently in the parsed representation.
   - Any syntax error (empty/whitespace-only input, unexpected token, unclosed parenthesis or bracket, trailing tokens, missing right-hand side, or wrong right-hand side kind such as `x == [1]` or `x in 1`) raises a parse error carrying the offending token's 0-based offset.
4. **Field Resolution**:
   - Resolve dotted field paths step-by-step starting from the input `Mapping` record.
   - If at any step the current object is not a `Mapping` or does not contain the key, the field resolves to a missing state strictly distinct from a present `None` (`null`) value.
5. **Strict Equality (`==` / `!=`)**:
   - Do **not** inherit Python's `True == 1` / `False == 0` quirk: booleans must never compare equal to `int` or `float` (`True == 1`, `False == 0`, and `True == 1.0` are all `False`), while numeric equality between `int` and `float` is preserved (`1 == 1.0` is `True`).
   - If the field is missing: `field == <anything>` (including `null`) evaluates to `False`, and `field != <anything>` (including `null`) evaluates to `True`.
   - If the field is present with value `None`: `field == null` is `True` and `field != null` is `False`.
6. **Ordering Comparisons (`<`, `<=`, `>`, `>=`)**:
   - If the field is missing, evaluates to `False`.
   - Valid only when both values are numeric (`int` or `float`, explicitly excluding `bool`) or both values are `str`.
   - Any other combination (e.g., `None`, `bool`, `str` vs `int`, lists, mappings) raises an evaluation error.
7. **Membership (`in`)**:
   - If the field is missing, evaluates to `False`.
   - Otherwise returns `True` if the field value equals any item in the right-hand list using the strict equality rule above.
8. **Containment (`contains`)**:
   - If the field is missing, evaluates to `False`.
   - If the field value is `str`: requires a `str` right-hand literal and performs substring checking; any non-`str` right-hand literal raises an evaluation error.
   - If the field value is `list` or `tuple`: returns `True` if any element equals the right-hand literal using the strict equality rule above.
   - Any other field value type (e.g., `int`, `bool`, `None`, `dict`) raises an evaluation error.
9. **Boolean Logic & Short-Circuiting**:
   - `NOT` negates the result of evaluating its operand.
   - `AND` evaluates its left operand first and immediately returns `False` without evaluating the right operand if the left is `False`.
   - `OR` evaluates its left operand first and immediately returns `True` without evaluating the right operand if the left is `True`.
   - Short-circuiting must prevent evaluation errors that would otherwise be raised by an unevaluated right operand.

## Testing Requirements

Write thorough `unittest` tests covering:
- Lexer: all token categories, case-insensitive keywords, single- and double-quoted strings with escapes (`\\`, `\"`, `\'`, `\n`, `\t`), positive/negative `int` and `float` literals, and lexical errors with exact 0-based positions for unterminated strings, invalid escapes, lone `=` / `!` / `-`, trailing dot `3.`, and unexpected characters.
- Parser: operator precedence (`NOT` > `AND` > `OR`), left-associativity of `AND` and `OR`, nested parentheses, chained `NOT NOT`, dotted field paths, AST immutability, empty and non-empty lists for `in`, and parse errors with exact 0-based positions for empty input, missing RHS, wrong RHS kind (`x == [1]`, `x in 1`), trailing comma `[1,]`, unclosed parentheses/brackets, and trailing tokens.
- Evaluator: nested field resolution across `Mapping`s (including non-mapping intermediates), missing vs present `None` (`null`), strict `bool` vs `int`/`float` equality (`True != 1`, `False != 0`, `1 == 1.0`), numeric and string ordering, evaluation errors on invalid ordering types (including `bool` and `None`), `in` with strict equality, `contains` on strings and lists/tuples and evaluation errors on invalid types, and short-circuiting of `AND`/`OR` skipping right-hand evaluation errors.
- Compiled filter reuse for single-record matching and filtering iterables of records.
