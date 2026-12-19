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


_COMPARISONS = {
    TokenType.EQ, TokenType.NEQ, TokenType.LT, TokenType.LTE,
    TokenType.GT, TokenType.GTE, TokenType.IN, TokenType.CONTAINS,
}


class _Parser:
    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = iter(tokens)
        self._current = next(self._tokens)

    def _advance(self) -> Token:
        token = self._current
        self._current = next(self._tokens)
        return token

    def _accept(self, kind: TokenType) -> bool:
        if self._current.type != kind:
            return False

        self._advance()
        return True

    def _expect(self, kind: TokenType) -> Token:
        if self._current.type != kind:
            raise ParseError(f"Expected {kind.value}", self._current.position)

        return self._advance()

    def parse(self) -> Expr:
        expr = self._parse_or()
        if self._current.type != TokenType.EOF:
            raise ParseError("Unexpected trailing token", self._current.position)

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

        if self._accept(TokenType.LPAREN):
            expr = self._parse_or()
            self._expect(TokenType.RPAREN)
            return expr

        return self._parse_comparison()

    def _parse_comparison(self) -> ComparisonExpr:
        path = [self._expect(TokenType.IDENT).value]
        while self._accept(TokenType.DOT):
            path.append(self._expect(TokenType.IDENT).value)

        if self._current.type not in _COMPARISONS:
            raise ParseError("Expected comparison operator", self._current.position)

        operator = self._advance()
        value = (
            self._parse_list() if operator.type == TokenType.IN else self._parse_literal()
        )
        return ComparisonExpr(FieldRef(tuple(path)), operator.value.lower(), value)

    def _parse_list(self) -> ListLiteral:
        self._expect(TokenType.LBRACKET)
        items: list[Literal] = []
        if self._current.type != TokenType.RBRACKET:
            items.append(self._parse_literal())
            while self._accept(TokenType.COMMA):
                items.append(self._parse_literal())

        self._expect(TokenType.RBRACKET)
        return ListLiteral(tuple(items))

    def _parse_literal(self) -> Literal:
        token = self._current
        if self._accept(TokenType.STRING):
            return Literal(token.value)
        if self._accept(TokenType.NUMBER):
            text = token.value
            return Literal(float(text) if "." in text else int(text))
        if self._accept(TokenType.BOOL):
            return Literal(token.value == "true")
        if self._accept(TokenType.NULL):
            return Literal(None)

        raise ParseError("Expected literal", token.position)


def parse(source: str) -> Expr:
    return _Parser(tokenize(source)).parse()
