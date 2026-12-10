"""Recursive descent parser for the filter DSL."""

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
    """Parse ``source`` into an immutable AST."""
    return _Parser(tokenize(source)).parse_expr()


def _describe(token: Token) -> str:
    if token.type is TokenType.EOF:
        return "end of input"
    return f"{token.type.value} {token.value!r}"


class _Parser:
    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    def parse_expr(self) -> Expr:
        expr = self._parse_or()
        self._expect(TokenType.EOF, "end of input")
        return expr

    def _peek(self) -> Token:
        return self._tokens[self._index]

    def _advance(self) -> Token:
        token = self._tokens[self._index]
        if token.type is not TokenType.EOF:
            self._index += 1
        return token

    def _expect(self, token_type: TokenType, expected: str) -> Token:
        token = self._peek()
        if token.type is not token_type:
            raise ParseError(f"Expected {expected}, got {_describe(token)}", token.position)
        return self._advance()

    def _parse_or(self) -> Expr:
        left = self._parse_and()
        while self._peek().type is TokenType.OR:
            self._advance()
            left = BinaryExpr("OR", left, self._parse_and())
        return left

    def _parse_and(self) -> Expr:
        left = self._parse_not()
        while self._peek().type is TokenType.AND:
            self._advance()
            left = BinaryExpr("AND", left, self._parse_not())
        return left

    def _parse_not(self) -> Expr:
        if self._peek().type is TokenType.NOT:
            self._advance()
            return UnaryExpr("NOT", self._parse_not())
        return self._parse_primary()

    def _parse_primary(self) -> Expr:
        if self._peek().type is TokenType.LPAREN:
            self._advance()
            expr = self._parse_or()
            self._expect(TokenType.RPAREN, "')'")
            return expr
        return self._parse_comparison()

    def _parse_comparison(self) -> ComparisonExpr:
        field = self._parse_field_ref()
        operator_token = self._peek()

        if operator_token.type is TokenType.IN:
            self._advance()
            return ComparisonExpr(field, "in", self._parse_list())

        operator = _SCALAR_OPERATORS.get(operator_token.type)
        if operator is None:
            raise ParseError(
                f"Expected comparison operator, got {_describe(operator_token)}",
                operator_token.position,
            )
        self._advance()
        return ComparisonExpr(field, operator, self._parse_literal())

    def _parse_field_ref(self) -> FieldRef:
        path = [self._expect(TokenType.IDENT, "field name").value]
        while self._peek().type is TokenType.DOT:
            self._advance()
            path.append(self._expect(TokenType.IDENT, "field name").value)
        return FieldRef(tuple(path))

    def _parse_list(self) -> ListLiteral:
        self._expect(TokenType.LBRACKET, "'['")
        items: list[Literal] = []

        if self._peek().type is not TokenType.RBRACKET:
            items.append(self._parse_literal())
            while self._peek().type is TokenType.COMMA:
                self._advance()
                items.append(self._parse_literal())

        self._expect(TokenType.RBRACKET, "']'")
        return ListLiteral(tuple(items))

    def _parse_literal(self) -> Literal:
        token = self._peek()
        if token.type not in _LITERAL_TYPES:
            raise ParseError(f"Expected literal, got {_describe(token)}", token.position)
        self._advance()

        if token.type is TokenType.STRING:
            return Literal(token.value)
        if token.type is TokenType.NUMBER:
            return Literal(float(token.value) if "." in token.value else int(token.value))
        if token.type is TokenType.BOOL:
            return Literal(token.value == "true")
        return Literal(None)
