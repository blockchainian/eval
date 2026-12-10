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


class _Parser:
    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    def _current(self) -> Token:
        return self._tokens[self._index]

    def _advance(self) -> Token:
        token = self._tokens[self._index]
        if self._index < len(self._tokens) - 1:
            self._index += 1
        return token

    def _expect(self, token_type: TokenType, message: str) -> Token:
        token = self._current()
        if token.type != token_type:
            raise ParseError(message, token.position)
        return self._advance()

    def parse(self) -> Expr:
        expr = self._parse_or()
        trailing = self._current()
        if trailing.type != TokenType.EOF:
            raise ParseError(f"Unexpected token {trailing.value!r}", trailing.position)
        return expr

    def _parse_or(self) -> Expr:
        expr = self._parse_and()
        while self._current().type == TokenType.OR:
            self._advance()
            right = self._parse_and()
            expr = BinaryExpr(operator="OR", left=expr, right=right)
        return expr

    def _parse_and(self) -> Expr:
        expr = self._parse_not()
        while self._current().type == TokenType.AND:
            self._advance()
            right = self._parse_not()
            expr = BinaryExpr(operator="AND", left=expr, right=right)
        return expr

    def _parse_not(self) -> Expr:
        if self._current().type == TokenType.NOT:
            self._advance()
            operand = self._parse_not()
            return UnaryExpr(operator="NOT", operand=operand)
        return self._parse_primary()

    def _parse_primary(self) -> Expr:
        token = self._current()
        if token.type == TokenType.LPAREN:
            self._advance()
            expr = self._parse_or()
            self._expect(TokenType.RPAREN, "Expected ')'")
            return expr
        return self._parse_comparison()

    def _parse_comparison(self) -> ComparisonExpr:
        field = self._parse_field_ref()
        op_token = self._current()
        operator = _COMPARISON_OPERATORS.get(op_token.type)
        if operator is None:
            raise ParseError("Expected comparison operator", op_token.position)
        self._advance()

        if operator == "in":
            value: Literal | ListLiteral = self._parse_list_literal()
        else:
            value = self._parse_literal()

        return ComparisonExpr(field=field, operator=operator, value=value)

    def _parse_field_ref(self) -> FieldRef:
        first = self._expect(TokenType.IDENT, "Expected field identifier")
        parts = [first.value]
        while self._current().type == TokenType.DOT:
            self._advance()
            segment = self._expect(TokenType.IDENT, "Expected identifier after '.'")
            parts.append(segment.value)
        return FieldRef(path=tuple(parts))

    def _parse_list_literal(self) -> ListLiteral:
        self._expect(TokenType.LBRACKET, "Expected '[' for list literal")
        items: list[Literal] = []
        if self._current().type != TokenType.RBRACKET:
            items.append(self._parse_literal())
            while self._current().type == TokenType.COMMA:
                self._advance()
                items.append(self._parse_literal())
        self._expect(TokenType.RBRACKET, "Expected ']'")
        return ListLiteral(items=tuple(items))

    def _parse_literal(self) -> Literal:
        token = self._current()
        if token.type == TokenType.STRING:
            self._advance()
            return Literal(value=token.value)
        if token.type == TokenType.NUMBER:
            self._advance()
            if "." in token.value:
                return Literal(value=float(token.value))
            return Literal(value=int(token.value))
        if token.type == TokenType.BOOL:
            self._advance()
            return Literal(value=(token.value == "true"))
        if token.type == TokenType.NULL:
            self._advance()
            return Literal(value=None)
        raise ParseError("Expected literal value", token.position)


def parse(source: str) -> Expr:
    tokens = tokenize(source)
    return _Parser(tokens).parse()
