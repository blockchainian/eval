# Specification: Query Filter DSL Parser & Evaluator (`p3-filter-dsl`)

## Overview

Implement a zero-dependency Python library that lexes, parses, and evaluates a structured query filter DSL against Python mapping records. The implementation must use a hand-written lexer, recursive descent parser producing immutable AST nodes, and an evaluator with strict typing and short-circuit boolean logic.

## Runtime & Tooling

- Python 3.11+ (stdlib only, no third-party packages).
- Test command: `PYTHONPATH=src python3 -m unittest discover -s tests -v`
- All public functions, methods, classes, and dataclass fields must have accurate Python type annotations.

## Directory Structure

```
p3-filter-dsl/
├── pyproject.toml
├── src/
│   └── filter_dsl/
│       ├── __init__.py       # Public exports
│       ├── errors.py         # FilterError, LexError, ParseError, EvalError
│       ├── ast_nodes.py      # Immutable AST dataclasses
│       ├── lexer.py          # TokenType, Token, tokenize()
│       ├── parser.py         # parse()
│       └── evaluator.py      # evaluate(), CompiledFilter, compile_filter()
└── tests/
    └── test_filter_dsl.py    # Comprehensive unittest suite
```

## Public API

### `src/filter_dsl/errors.py`

1. `class FilterError(Exception)` — base exception for all library errors.
2. `class LexError(FilterError)`:
   - Attributes: `message: str`, `position: int` (0-based character offset in `source`)
   - `__init__(self, message: str, position: int) -> None`
3. `class ParseError(FilterError)`:
   - Attributes: `message: str`, `position: int` (0-based character offset of the offending token)
   - `__init__(self, message: str, position: int) -> None`
4. `class EvalError(FilterError)`:
   - Attributes: `message: str`
   - `__init__(self, message: str) -> None`

### `src/filter_dsl/lexer.py`

```python
class TokenType(Enum):
    IDENT = "IDENT"
    STRING = "STRING"
    NUMBER = "NUMBER"
    BOOL = "BOOL"
    NULL = "NULL"
    LPAREN = "LPAREN"
    RPAREN = "RPAREN"
    LBRACKET = "LBRACKET"
    RBRACKET = "RBRACKET"
    COMMA = "COMMA"
    DOT = "DOT"
    EQ = "EQ"
    NEQ = "NEQ"
    LT = "LT"
    LTE = "LTE"
    GT = "GT"
    GTE = "GTE"
    AND = "AND"
    OR = "OR"
    NOT = "NOT"
    IN = "IN"
    CONTAINS = "CONTAINS"
    EOF = "EOF"

@dataclass(frozen=True)
class Token:
    type: TokenType
    value: str
    position: int
```

- `def tokenize(source: str) -> list[Token]`
  - Always appends `Token(TokenType.EOF, "", len(source))` as the final token.
  - Whitespace (`' '`, `'\t'`, `'\n'`, `'\r'`) is skipped.
  - Identifiers: start with ASCII letter or `'_'`, followed by ASCII letters, digits, or `'_'` (`[A-Za-z_][A-Za-z0-9_]*`).
  - Keywords (matched case-insensitively when scanning an identifier):
    - `AND` -> `TokenType.AND`
    - `OR` -> `TokenType.OR`
    - `NOT` -> `TokenType.NOT`
    - `IN` -> `TokenType.IN`
    - `CONTAINS` -> `TokenType.CONTAINS`
    - `true`, `false` -> `TokenType.BOOL` (store normalized lowercase `"true"` or `"false"` in `token.value`)
    - `null` -> `TokenType.NULL` (store `"null"` in `token.value`)
  - Operators & punctuation: `(`, `)`, `[`, `]`, `,`, `.`, `==`, `!=`, `<=`, `>=`, `<`, `>`.
    - A lone `=` or `!` is a `LexError` at its position.
  - Strings: enclosed in `"..."` or `'...'`.
    - Supported escape sequences: `\\`, `\"`, `\'`, `\n`, `\t`.
    - `token.value` stores the unescaped string content (without surrounding quotes).
    - `token.position` is the index of the opening quote.
    - Unterminated string or invalid escape sequence raises `LexError` at the relevant position.
  - Numbers: optional leading `-` followed by one or more digits, optionally followed by `.` and one or more digits (e.g., `0`, `42`, `-7`, `3.14`, `-0.5`).
    - A lone `-` not followed by a digit, or trailing dot like `3.` without digits after `.`, raises `LexError`.
  - Any other unexpected character raises `LexError` at its position.

### `src/filter_dsl/ast_nodes.py`

All AST nodes are `@dataclass(frozen=True)`:

```python
@dataclass(frozen=True)
class FieldRef:
    path: tuple[str, ...]

@dataclass(frozen=True)
class Literal:
    value: str | int | float | bool | None

@dataclass(frozen=True)
class ListLiteral:
    items: tuple[Literal, ...]

@dataclass(frozen=True)
class ComparisonExpr:
    field: FieldRef
    operator: str  # "==", "!=", "<", "<=", ">", ">=", "in", "contains"
    value: Literal | ListLiteral

@dataclass(frozen=True)
class UnaryExpr:
    operator: str  # "NOT"
    operand: Expr

@dataclass(frozen=True)
class BinaryExpr:
    operator: str  # "AND" | "OR"
    left: Expr
    right: Expr

Expr = ComparisonExpr | UnaryExpr | BinaryExpr
```

### `src/filter_dsl/parser.py`

- `def parse(source: str) -> Expr`
  - Calls `tokenize(source)` and parses according to this grammar:
    ```
    expr        := or_expr EOF
    or_expr     := and_expr ( OR and_expr )*           # left-associative
    and_expr    := not_expr ( AND not_expr )*          # left-associative
    not_expr    := NOT not_expr | primary
    primary     := LPAREN or_expr RPAREN | comparison
    comparison  := field_ref comp_op rhs
    field_ref   := IDENT ( DOT IDENT )*
    ```
  - Operator-specific RHS rules:
    - For `==`, `!=`, `<`, `<=`, `>`, `>=`, `contains`: `rhs` must be a `Literal` (`STRING`, `NUMBER`, `BOOL`, or `NULL`).
    - For `in`: `rhs` must be a `ListLiteral`: `LBRACKET ( literal ( COMMA literal )* )? RBRACKET` (empty list `[]` is valid; trailing comma like `[1,]` is a `ParseError`).
  - Operator normalization in `ComparisonExpr.operator`: lowercase `"in"` and `"contains"`, exact symbol for `"=="`, `"!="`, `"<"`, `"<="`, `">"`, `">="`.
  - Operator normalization in `UnaryExpr.operator` and `BinaryExpr.operator`: uppercase `"NOT"`, `"AND"`, `"OR"`.
  - Number literal parsing: convert to `int` if no `.` in token text, else `float`.
  - Any syntax error (empty input, unexpected token, unclosed paren/bracket, trailing tokens, missing RHS, wrong RHS kind) raises `ParseError` with the offending token's `position`.

### `src/filter_dsl/evaluator.py`

- `def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool`
- `@dataclass(frozen=True) class CompiledFilter`:
  - `source: str`
  - `ast: Expr`
  - `def matches(self, record: Mapping[str, Any]) -> bool`
  - `def filter_records(self, records: Iterable[Mapping[str, Any]]) -> list[Mapping[str, Any]]`
- `def compile_filter(source: str) -> CompiledFilter`

### `src/filter_dsl/__init__.py`

Exports all public symbols via `__all__`:
`FilterError`, `LexError`, `ParseError`, `EvalError`, `TokenType`, `Token`, `tokenize`, `FieldRef`, `Literal`, `ListLiteral`, `ComparisonExpr`, `UnaryExpr`, `BinaryExpr`, `Expr`, `parse`, `evaluate`, `CompiledFilter`, `compile_filter`.

## Behavioral Requirements

1. **Field Resolution**:
   - Traverse `field.path` step-by-step starting from `record`.
   - At each step, if the current object is a `Mapping` and contains the key, advance to `current[key]`; otherwise the field resolves to `MISSING` (a private sentinel distinct from `None`).
2. **Strict Equality (`==` / `!=`)**:
   - In Python, `isinstance(True, int)` is `True` and `True == 1`. This library MUST NOT treat `bool` as equal to `int` or `float`:
     - `True == 1` is `False`; `False == 0` is `False`; `True == 1.0` is `False`.
     - `1 == 1.0` IS `True` (int and float numeric equality is preserved).
   - If the field is `MISSING`:
     - `field == <anything>` (including `null`) evaluates to `False`.
     - `field != <anything>` (including `null`) evaluates to `True`.
   - If the field is present with value `None`:
     - `field == null` is `True`; `field != null` is `False`.
3. **Ordering Comparisons (`<`, `<=`, `>`, `>=`)**:
   - If the field is `MISSING`: evaluates to `False`.
   - Valid ordered comparisons:
     - Both values are numeric (`int | float`, explicitly excluding `bool`).
     - Both values are `str`.
   - Any other combination (e.g., `None`, `bool`, `str` vs `int`, `list`, `dict`) raises `EvalError`.
4. **Membership (`in`)**:
   - If the field is `MISSING`: evaluates to `False`.
   - Otherwise returns `True` if the field value strictly equals (using the strict equality rule above) any item in `ListLiteral.items`.
5. **Containment (`contains`)**:
   - If the field is `MISSING`: evaluates to `False`.
   - If field value is `str`:
     - If RHS value is `str`, returns `rhs in field_value`.
     - Otherwise raises `EvalError`.
   - If field value is `list` or `tuple`:
     - Returns `True` if any element in the sequence strictly equals (using the strict equality rule above) the RHS literal value.
   - Any other field value type (e.g., `int`, `bool`, `None`, `dict`) raises `EvalError`.
6. **Boolean Operators & Short-Circuiting**:
   - `NOT`: returns `not evaluate(operand, record)`.
   - `AND`: evaluates `left`; if `False`, returns `False` immediately without evaluating `right`.
   - `OR`: evaluates `left`; if `True`, returns `True` immediately without evaluating `right`.

## Testing Requirements

Write thorough `unittest` tests in `tests/test_filter_dsl.py` covering:
- Lexer: all token types, case-insensitive keywords, single/double-quoted strings with escapes (`\\`, `\"`, `\'`, `\n`, `\t`), positive/negative ints and floats, `LexError` with exact `position` for unterminated strings, bad escapes, lone `=` / `!` / `-`, trailing dot `3.`, unexpected characters.
- Parser: operator precedence (`NOT` > `AND` > `OR`), left-associativity of `AND` and `OR`, nested parentheses, chained `NOT NOT`, dotted field paths, empty and non-empty lists for `in`, `ParseError` with exact `position` for empty input, missing RHS, wrong RHS type (e.g. `x == [1]` or `x in 1`), trailing comma `[1,]`, unclosed paren/bracket, trailing tokens.
- Evaluator: nested field lookup, `MISSING` vs `None` (`null`), strict `bool` vs `int`/`float` equality (`True != 1`, `False != 0`, `1 == 1.0`), numeric and string ordering, `EvalError` on invalid ordering types (including `bool` and `None`), `in` with strict equality, `contains` on strings and lists/tuples and `EvalError` on invalid types, short-circuiting of `AND` and `OR` (proving RHS `EvalError` is skipped when short-circuited).
- `compile_filter` and `CompiledFilter.matches` / `filter_records`.
