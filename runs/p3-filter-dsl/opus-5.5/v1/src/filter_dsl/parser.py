"""Recursive descent parser for the filter DSL."""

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

__all__ = ["parse"]

_SCALAR_OPERATORS: dict[TokenType, str] = {
    TokenType.EQ: "==",
    TokenType.NEQ: "!=",
    TokenType.LT: "<",
    TokenType.LTE: "<=",
    TokenType.GT: ">",
    TokenType.GTE: ">=",
    TokenType.CONTAINS: "contains",
}

_LITERAL_TYPES: frozenset[TokenType] = frozenset(
    {TokenType.STRING, TokenType.NUMBER, TokenType.BOOL, TokenType.NULL}
)


def parse(source: str) -> Expr:
    """Parse ``source`` into an immutable AST, raising ``ParseError`` on bad syntax."""
    return _Parser(tokenize(source)).parse_expr()


def _describe(token: Token) -> str:
    if token.type is TokenType.EOF:
        return "end of input"
    return f"{token.type.value} {token.value!r}"


class _Parser:
    """Holds the token stream and cursor for a single parse."""

    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    def _peek(self) -> Token:
        return self._tokens[self._index]

    def _advance(self) -> Token:
        token = self._tokens[self._index]
        if token.type is not TokenType.EOF:
            self._index += 1
        return token

    def _expect(self, token_type: TokenType, what: str) -> Token:
        token = self._peek()
        if token.type is not token_type:
            raise ParseError(f"Expected {what}, got {_describe(token)}", token.position)
        return self._advance()

    # expr := or_expr EOF
    def parse_expr(self) -> Expr:
        expr = self._or_expr()
        self._expect(TokenType.EOF, "end of input")
        return expr

    # or_expr := and_expr ( OR and_expr )*
    def _or_expr(self) -> Expr:
        left = self._and_expr()
        while self._peek().type is TokenType.OR:
            self._advance()
            left = BinaryExpr("OR", left, self._and_expr())
        return left

    # and_expr := not_expr ( AND not_expr )*
    def _and_expr(self) -> Expr:
        left = self._not_expr()
        while self._peek().type is TokenType.AND:
            self._advance()
            left = BinaryExpr("AND", left, self._not_expr())
        return left

    # not_expr := NOT not_expr | primary
    def _not_expr(self) -> Expr:
        if self._peek().type is TokenType.NOT:
            self._advance()
            return UnaryExpr("NOT", self._not_expr())
        return self._primary()

    # primary := LPAREN or_expr RPAREN | comparison
    def _primary(self) -> Expr:
        if self._peek().type is TokenType.LPAREN:
            self._advance()
            expr = self._or_expr()
            self._expect(TokenType.RPAREN, "')'")
            return expr
        return self._comparison()

    # comparison := field_ref comp_op rhs
    def _comparison(self) -> ComparisonExpr:
        field = self._field_ref()
        op_token = self._peek()
        if op_token.type is TokenType.IN:
            self._advance()
            return ComparisonExpr(field, "in", self._list_literal())
        operator = _SCALAR_OPERATORS.get(op_token.type)
        if operator is None:
            raise ParseError(
                f"Expected comparison operator, got {_describe(op_token)}",
                op_token.position,
            )
        self._advance()
        return ComparisonExpr(field, operator, self._literal())

    # field_ref := IDENT ( DOT IDENT )*
    def _field_ref(self) -> FieldRef:
        parts = [self._expect(TokenType.IDENT, "field name").value]
        while self._peek().type is TokenType.DOT:
            self._advance()
            parts.append(self._expect(TokenType.IDENT, "field name after '.'").value)
        return FieldRef(tuple(parts))

    # list := LBRACKET ( literal ( COMMA literal )* )? RBRACKET
    def _list_literal(self) -> ListLiteral:
        self._expect(TokenType.LBRACKET, "'[' to start a list")
        items: list[Literal] = []
        if self._peek().type is not TokenType.RBRACKET:
            items.append(self._literal())
            while self._peek().type is TokenType.COMMA:
                self._advance()
                items.append(self._literal())
        self._expect(TokenType.RBRACKET, "',' or ']'")
        return ListLiteral(tuple(items))

    def _literal(self) -> Literal:
        token = self._peek()
        if token.type not in _LITERAL_TYPES:
            raise ParseError(f"Expected literal, got {_describe(token)}", token.position)
        self._advance()
        return Literal(_literal_value(token))


def _literal_value(token: Token) -> str | int | float | bool | None:
    if token.type is TokenType.STRING:
        return token.value
    if token.type is TokenType.NUMBER:
        return float(token.value) if "." in token.value else int(token.value)
    if token.type is TokenType.BOOL:
        return token.value == "true"
    return None
