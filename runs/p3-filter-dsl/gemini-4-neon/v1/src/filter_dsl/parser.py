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

    def peek(self) -> Token:
        return self._tokens[self._index]

    def advance(self) -> Token:
        token = self._tokens[self._index]

        if self._index < len(self._tokens) - 1:
            self._index += 1

        return token

    def expect(self, token_type: TokenType, message: str) -> Token:
        token = self.peek()

        if token.type != token_type:
            raise ParseError(message, token.position)

        return self.advance()

    def parse_expression(self) -> Expr:
        expr = self.parse_or()

        token = self.peek()
        if token.type != TokenType.EOF:
            raise ParseError(f"Unexpected token {token.value!r}", token.position)

        return expr

    def parse_or(self) -> Expr:
        expr = self.parse_and()

        while self.peek().type == TokenType.OR:
            self.advance()
            right = self.parse_and()
            expr = BinaryExpr(operator="OR", left=expr, right=right)

        return expr

    def parse_and(self) -> Expr:
        expr = self.parse_not()

        while self.peek().type == TokenType.AND:
            self.advance()
            right = self.parse_not()
            expr = BinaryExpr(operator="AND", left=expr, right=right)

        return expr

    def parse_not(self) -> Expr:
        if self.peek().type == TokenType.NOT:
            self.advance()
            operand = self.parse_not()
            return UnaryExpr(operator="NOT", operand=operand)

        return self.parse_primary()

    def parse_primary(self) -> Expr:
        if self.peek().type == TokenType.LPAREN:
            self.advance()
            expr = self.parse_or()
            self.expect(TokenType.RPAREN, "Expected ')'")
            return expr

        return self.parse_comparison()

    def parse_comparison(self) -> ComparisonExpr:
        field = self.parse_field_ref()

        op_token = self.peek()
        operator = _COMPARISON_OPERATORS.get(op_token.type)
        if operator is None:
            raise ParseError("Expected comparison operator", op_token.position)
        self.advance()

        value: Literal | ListLiteral
        if operator == "in":
            value = self.parse_list_literal()
        else:
            value = self.parse_literal()

        return ComparisonExpr(field=field, operator=operator, value=value)

    def parse_field_ref(self) -> FieldRef:
        first = self.expect(TokenType.IDENT, "Expected field identifier")
        parts = [first.value]

        while self.peek().type == TokenType.DOT:
            self.advance()
            segment = self.expect(TokenType.IDENT, "Expected field identifier after '.'")
            parts.append(segment.value)

        return FieldRef(path=tuple(parts))

    def parse_list_literal(self) -> ListLiteral:
        self.expect(TokenType.LBRACKET, "Expected '[' for list literal")

        if self.peek().type == TokenType.RBRACKET:
            self.advance()
            return ListLiteral(items=())

        items = [self.parse_literal()]

        while self.peek().type == TokenType.COMMA:
            self.advance()
            items.append(self.parse_literal())

        self.expect(TokenType.RBRACKET, "Expected ']' or ',' in list literal")

        return ListLiteral(items=tuple(items))

    def parse_literal(self) -> Literal:
        token = self.peek()

        if token.type == TokenType.STRING:
            self.advance()
            return Literal(value=token.value)

        if token.type == TokenType.NUMBER:
            self.advance()
            number: int | float = (
                float(token.value) if "." in token.value else int(token.value)
            )
            return Literal(value=number)

        if token.type == TokenType.BOOL:
            self.advance()
            return Literal(value=token.value == "true")

        if token.type == TokenType.NULL:
            self.advance()
            return Literal(value=None)

        raise ParseError("Expected literal value", token.position)


def parse(source: str) -> Expr:
    tokens = tokenize(source)
    parser = _Parser(tokens)
    return parser.parse_expression()
