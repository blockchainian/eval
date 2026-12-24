"""Parser turning filter DSL source text into an immutable AST.

Boolean structure is parsed with explicit operator and operand stacks, so
nesting depth never consumes the Python call stack.
"""

from __future__ import annotations

from .ast_nodes import (
    BinaryExpr,
    ComparisonExpr,
    Expr,
    FieldRef,
    ListLiteral,
    Literal,
    UnaryExpr,
)
from .errors import ParseError
from .lexer import Token, TokenType, tokenize

_PRECEDENCE: dict[TokenType, int] = {TokenType.OR: 1, TokenType.AND: 2}

_COMPARISON_OPERATORS: dict[TokenType, str] = {
    TokenType.EQ: "==",
    TokenType.NEQ: "!=",
    TokenType.LT: "<",
    TokenType.LTE: "<=",
    TokenType.GT: ">",
    TokenType.GTE: ">=",
    TokenType.IN: "in",
    TokenType.CONTAINS: "contains",
}


class _TokenCursor:
    """Forward-only reader over a token list that ends with EOF."""

    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    def peek(self) -> Token:
        return self._tokens[self._index]

    def advance(self) -> Token:
        token = self._tokens[self._index]
        if token.type is not TokenType.EOF:
            self._index += 1
        return token

    def accept(self, token_type: TokenType) -> bool:
        if self.peek().type is not token_type:
            return False
        self.advance()
        return True

    def expect(self, token_type: TokenType, description: str) -> Token:
        token = self.peek()
        if token.type is not token_type:
            raise ParseError(f"expected {description}", token.position)
        return self.advance()


def parse(source: str) -> Expr:
    """Parse source into an expression tree, raising ParseError on bad syntax."""
    cursor = _TokenCursor(tokenize(source))
    operands: list[Expr] = []
    # Pending NOT, AND, OR and LPAREN tokens, innermost last.
    operators: list[TokenType] = []
    open_paren_count = 0

    while True:
        # Prefix position: any number of NOT and "(" before one comparison.
        while cursor.peek().type in (TokenType.NOT, TokenType.LPAREN):
            prefix_type = cursor.advance().type
            if prefix_type is TokenType.LPAREN:
                open_paren_count += 1
            operators.append(prefix_type)

        operands.append(_parse_comparison(cursor))
        _apply_pending_nots(operands, operators)

        # Suffix position: close any groups that end here.
        while open_paren_count and cursor.accept(TokenType.RPAREN):
            _reduce_binary_operators(operands, operators, min_precedence=1)
            operators.pop()
            open_paren_count -= 1
            _apply_pending_nots(operands, operators)

        next_type = cursor.peek().type
        if next_type not in _PRECEDENCE:
            break
        cursor.advance()
        _reduce_binary_operators(operands, operators, _PRECEDENCE[next_type])
        operators.append(next_type)

    if open_paren_count:
        cursor.expect(TokenType.RPAREN, "')'")
    cursor.expect(TokenType.EOF, "AND, OR or end of input")
    _reduce_binary_operators(operands, operators, min_precedence=1)
    return operands[0]


def _apply_pending_nots(operands: list[Expr], operators: list[TokenType]) -> None:
    while operators and operators[-1] is TokenType.NOT:
        operators.pop()
        operands.append(UnaryExpr("NOT", operands.pop()))


def _reduce_binary_operators(
    operands: list[Expr], operators: list[TokenType], min_precedence: int
) -> None:
    """Combine operands for stacked operators binding at least min_precedence.

    Stops at an LPAREN. Reducing equal precedence first gives left
    associativity.
    """
    while operators and _PRECEDENCE.get(operators[-1], 0) >= min_precedence:
        operator_type = operators.pop()
        right = operands.pop()
        left = operands.pop()
        operands.append(BinaryExpr(operator_type.value, left, right))


def _parse_comparison(cursor: _TokenCursor) -> ComparisonExpr:
    field = _parse_field_ref(cursor)

    operator_token = cursor.peek()
    operator = _COMPARISON_OPERATORS.get(operator_token.type)
    if operator is None:
        raise ParseError("expected a comparison operator", operator_token.position)
    cursor.advance()

    value: Literal | ListLiteral
    if operator_token.type is TokenType.IN:
        value = _parse_list_literal(cursor)
    else:
        value = _parse_literal(cursor)
    return ComparisonExpr(field, operator, value)


def _parse_field_ref(cursor: _TokenCursor) -> FieldRef:
    path = [cursor.expect(TokenType.IDENT, "a field name").value]
    while cursor.accept(TokenType.DOT):
        path.append(cursor.expect(TokenType.IDENT, "a field name after '.'").value)
    return FieldRef(tuple(path))


def _parse_list_literal(cursor: _TokenCursor) -> ListLiteral:
    cursor.expect(TokenType.LBRACKET, "'['")
    if cursor.accept(TokenType.RBRACKET):
        return ListLiteral(())

    items = [_parse_literal(cursor)]
    while cursor.accept(TokenType.COMMA):
        items.append(_parse_literal(cursor))
    cursor.expect(TokenType.RBRACKET, "',' or ']'")
    return ListLiteral(tuple(items))


def _parse_literal(cursor: _TokenCursor) -> Literal:
    token = cursor.peek()
    value: str | int | float | bool | None
    if token.type is TokenType.STRING:
        value = token.value
    elif token.type is TokenType.NUMBER:
        value = _convert_number(token)
    elif token.type is TokenType.BOOL:
        value = token.value == "true"
    elif token.type is TokenType.NULL:
        value = None
    else:
        raise ParseError("expected a literal value", token.position)
    cursor.advance()
    return Literal(value)


def _convert_number(token: Token) -> int | float:
    if "." in token.value:
        return float(token.value)
    try:
        return int(token.value)
    except ValueError as error:
        # CPython caps the digit count to keep int conversion from going quadratic.
        raise ParseError("integer literal has too many digits", token.position) from error
