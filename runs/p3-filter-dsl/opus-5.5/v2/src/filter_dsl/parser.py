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

_LITERAL_TYPES = frozenset({TokenType.STRING, TokenType.NUMBER, TokenType.BOOL, TokenType.NULL})


def parse(source: str) -> Expr:
    """Parse `source` into an immutable expression tree."""
    return _Parser(tokenize(source)).parse_source()


class _Parser:
    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    def parse_source(self) -> Expr:
        expr = self._parse_or()
        self._expect(TokenType.EOF, "end of input")
        return expr

    def _parse_or(self) -> Expr:
        expr = self._parse_and()
        while self._accept(TokenType.OR):
            expr = BinaryExpr("OR", expr, self._parse_and())
        return expr

    def _parse_and(self) -> Expr:
        expr = self._parse_not()
        while self._accept(TokenType.AND):
            expr = BinaryExpr("AND", expr, self._parse_not())
        return expr

    def _parse_not(self) -> Expr:
        if self._accept(TokenType.NOT):
            return UnaryExpr("NOT", self._parse_not())
        return self._parse_primary()

    def _parse_primary(self) -> Expr:
        if self._accept(TokenType.LPAREN):
            expr = self._parse_or()
            self._expect(TokenType.RPAREN, "')'")
            return expr
        return self._parse_comparison()

    def _parse_comparison(self) -> ComparisonExpr:
        field = self._parse_field_ref()

        token = self._peek()
        operator = _COMPARISON_OPERATORS.get(token.type)
        if operator is None:
            raise self._error_at(token, "comparison operator")
        self._advance()

        value = self._parse_list() if operator == "in" else self._parse_literal()
        return ComparisonExpr(field, operator, value)

    def _parse_field_ref(self) -> FieldRef:
        path = [self._expect(TokenType.IDENT, "field name").value]
        while self._accept(TokenType.DOT):
            path.append(self._expect(TokenType.IDENT, "field name").value)
        return FieldRef(tuple(path))

    def _parse_list(self) -> ListLiteral:
        self._expect(TokenType.LBRACKET, "'['")
        items: list[Literal] = []

        if not self._accept(TokenType.RBRACKET):
            items.append(self._parse_literal())
            while self._accept(TokenType.COMMA):
                items.append(self._parse_literal())
            self._expect(TokenType.RBRACKET, "']'")

        return ListLiteral(tuple(items))

    def _parse_literal(self) -> Literal:
        token = self._peek()
        if token.type not in _LITERAL_TYPES:
            raise self._error_at(token, "literal value")
        self._advance()

        match token.type:
            case TokenType.STRING:
                return Literal(token.value)
            case TokenType.NUMBER:
                return Literal(float(token.value) if "." in token.value else int(token.value))
            case TokenType.BOOL:
                return Literal(token.value == "true")
            case _:
                return Literal(None)

    def _peek(self) -> Token:
        return self._tokens[self._index]

    def _advance(self) -> Token:
        token = self._tokens[self._index]
        if token.type is not TokenType.EOF:
            self._index += 1
        return token

    def _accept(self, token_type: TokenType) -> bool:
        if self._peek().type is token_type:
            self._advance()
            return True
        return False

    def _expect(self, token_type: TokenType, description: str) -> Token:
        token = self._peek()
        if token.type is not token_type:
            raise self._error_at(token, description)
        return self._advance()

    @staticmethod
    def _error_at(token: Token, expected: str) -> ParseError:
        found = "end of input" if token.type is TokenType.EOF else repr(token.value)
        return ParseError(f"Expected {expected}, found {found}", token.position)
