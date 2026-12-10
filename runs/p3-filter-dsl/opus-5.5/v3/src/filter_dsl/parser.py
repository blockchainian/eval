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

_SCALAR_OPERATORS: dict[TokenType, str] = {
    TokenType.EQ: "==",
    TokenType.NEQ: "!=",
    TokenType.LT: "<",
    TokenType.LTE: "<=",
    TokenType.GT: ">",
    TokenType.GTE: ">=",
    TokenType.CONTAINS: "contains",
}

_LITERAL_TYPES = frozenset({TokenType.STRING, TokenType.NUMBER, TokenType.BOOL, TokenType.NULL})


def parse(source: str) -> Expr:
    """Parse ``source`` into an immutable expression tree."""
    return _Parser(tokenize(source)).parse_all()


class _Parser:
    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    def parse_all(self) -> Expr:
        expr = self._parse_or()
        self._expect(TokenType.EOF, "Unexpected token")
        return expr

    def _parse_or(self) -> Expr:
        left = self._parse_and()
        while self._accept(TokenType.OR):
            left = BinaryExpr("OR", left, self._parse_and())
        return left

    def _parse_and(self) -> Expr:
        left = self._parse_not()
        while self._accept(TokenType.AND):
            left = BinaryExpr("AND", left, self._parse_not())
        return left

    def _parse_not(self) -> Expr:
        if self._accept(TokenType.NOT):
            return UnaryExpr("NOT", self._parse_not())
        return self._parse_primary()

    def _parse_primary(self) -> Expr:
        if self._accept(TokenType.LPAREN):
            expr = self._parse_or()
            self._expect(TokenType.RPAREN, "Expected ')'")
            return expr
        return self._parse_comparison()

    def _parse_comparison(self) -> ComparisonExpr:
        field = self._parse_field_ref()
        token = self._advance()

        if token.type == TokenType.IN:
            return ComparisonExpr(field, "in", self._parse_list())

        operator = _SCALAR_OPERATORS.get(token.type)
        if operator is None:
            raise ParseError("Expected comparison operator", token.position)

        return ComparisonExpr(field, operator, self._parse_literal())

    def _parse_field_ref(self) -> FieldRef:
        path = [self._expect(TokenType.IDENT, "Expected field name").value]
        while self._accept(TokenType.DOT):
            path.append(self._expect(TokenType.IDENT, "Expected field name after '.'").value)
        return FieldRef(tuple(path))

    def _parse_list(self) -> ListLiteral:
        self._expect(TokenType.LBRACKET, "Expected '[' after 'in'")

        items: list[Literal] = []
        if not self._accept(TokenType.RBRACKET):
            items.append(self._parse_literal())
            while self._accept(TokenType.COMMA):
                items.append(self._parse_literal())
            self._expect(TokenType.RBRACKET, "Expected ',' or ']'")

        return ListLiteral(tuple(items))

    def _parse_literal(self) -> Literal:
        token = self._advance()
        if token.type not in _LITERAL_TYPES:
            raise ParseError("Expected literal value", token.position)

        if token.type == TokenType.STRING:
            return Literal(token.value)
        if token.type == TokenType.NUMBER:
            return Literal(float(token.value) if "." in token.value else int(token.value))
        if token.type == TokenType.BOOL:
            return Literal(token.value == "true")
        return Literal(None)

    def _advance(self) -> Token:
        token = self._tokens[self._index]
        if token.type != TokenType.EOF:
            self._index += 1
        return token

    def _accept(self, token_type: TokenType) -> bool:
        if self._tokens[self._index].type != token_type:
            return False
        self._advance()
        return True

    def _expect(self, token_type: TokenType, message: str) -> Token:
        token = self._advance()
        if token.type != token_type:
            raise ParseError(message, token.position)
        return token
