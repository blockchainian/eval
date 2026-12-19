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
        self._pos = 0

    def _current(self) -> Token:
        return self._tokens[self._pos]

    def _advance(self) -> Token:
        token = self._tokens[self._pos]
        if self._pos < len(self._tokens) - 1:
            self._pos += 1
        return token

    def _expect(self, token_type: TokenType, message: str) -> Token:
        token = self._current()
        if token.type is not token_type:
            raise ParseError(message, token.position)
        return self._advance()

    def parse_expr(self) -> Expr:
        expr = self._parse_or()
        if self._current().type is not TokenType.EOF:
            token = self._current()
            raise ParseError(f"Unexpected token {token.value!r}", token.position)
        return expr

    def _parse_or(self) -> Expr:
        left = self._parse_and()
        while self._current().type is TokenType.OR:
            self._advance()
            right = self._parse_and()
            left = BinaryExpr(operator="OR", left=left, right=right)
        return left

    def _parse_and(self) -> Expr:
        left = self._parse_not()
        while self._current().type is TokenType.AND:
            self._advance()
            right = self._parse_not()
            left = BinaryExpr(operator="AND", left=left, right=right)
        return left

    def _parse_not(self) -> Expr:
        if self._current().type is TokenType.NOT:
            self._advance()
            return UnaryExpr(operator="NOT", operand=self._parse_not())
        return self._parse_primary()

    def _parse_primary(self) -> Expr:
        if self._current().type is TokenType.LPAREN:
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

        rhs: Literal | ListLiteral
        if operator == "in":
            rhs = self._parse_list_literal()
        else:
            rhs = self._parse_literal()

        return ComparisonExpr(field=field, operator=operator, value=rhs)

    def _parse_field_ref(self) -> FieldRef:
        first = self._expect(TokenType.IDENT, "Expected field name")
        parts: list[str] = [first.value]

        while self._current().type is TokenType.DOT:
            self._advance()
            segment = self._expect(TokenType.IDENT, "Expected field name after '.'")
            parts.append(segment.value)

        return FieldRef(path=tuple(parts))

    def _parse_list_literal(self) -> ListLiteral:
        self._expect(TokenType.LBRACKET, "Expected '[' for 'in' operator")

        if self._current().type is TokenType.RBRACKET:
            self._advance()
            return ListLiteral(items=())

        items: list[Literal] = [self._parse_literal()]
        while self._current().type is TokenType.COMMA:
            self._advance()
            items.append(self._parse_literal())

        self._expect(TokenType.RBRACKET, "Expected ']'")
        return ListLiteral(items=tuple(items))

    def _parse_literal(self) -> Literal:
        token = self._current()

        if token.type is TokenType.STRING:
            self._advance()
            return Literal(value=token.value)

        if token.type is TokenType.NUMBER:
            self._advance()
            value: int | float = float(token.value) if "." in token.value else int(token.value)
            return Literal(value=value)

        if token.type is TokenType.BOOL:
            self._advance()
            return Literal(value=(token.value == "true"))

        if token.type is TokenType.NULL:
            self._advance()
            return Literal(value=None)

        raise ParseError("Expected literal value", token.position)


def parse(source: str) -> Expr:
    tokens = tokenize(source)
    return _Parser(tokens).parse_expr()
