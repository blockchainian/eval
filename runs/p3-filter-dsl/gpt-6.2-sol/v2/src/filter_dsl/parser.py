from collections.abc import Callable
from decimal import Decimal

from .ast_nodes import BinaryExpr, ComparisonExpr, Expr, FieldRef, ListLiteral, Literal, UnaryExpr
from .errors import ParseError
from .lexer import Token, TokenType, tokenize


_COMPARISONS = (
    TokenType.EQ, TokenType.NEQ, TokenType.LT, TokenType.LTE,
    TokenType.GT, TokenType.GTE, TokenType.IN, TokenType.CONTAINS,
)


class _Parser:
    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    def _peek(self) -> Token:
        return self._tokens[self._index]

    def _take(self, *kinds: TokenType) -> Token:
        token = self._peek()
        if token.type not in kinds:
            expected = " or ".join(kind.value for kind in kinds)
            raise ParseError(f"Expected {expected}, got {token.type.value}", token.position)

        self._index += 1
        return token

    def _accept(self, kind: TokenType) -> bool:
        if self._peek().type != kind:
            return False
        self._index += 1
        return True

    def parse(self) -> Expr:
        expression = self._parse_or()
        self._take(TokenType.EOF)
        return expression

    def _parse_binary(self, operand: Callable[[], Expr], kind: TokenType) -> Expr:
        expression = operand()
        while self._accept(kind):
            expression = BinaryExpr(kind.value, expression, operand())
        return expression

    def _parse_or(self) -> Expr:
        return self._parse_binary(self._parse_and, TokenType.OR)

    def _parse_and(self) -> Expr:
        return self._parse_binary(self._parse_not, TokenType.AND)

    def _parse_not(self) -> Expr:
        if self._accept(TokenType.NOT):
            return UnaryExpr("NOT", self._parse_not())

        if self._accept(TokenType.LPAREN):
            expression = self._parse_or()
            self._take(TokenType.RPAREN)
            return expression

        return self._parse_comparison()

    def _parse_comparison(self) -> ComparisonExpr:
        path = [self._take(TokenType.IDENT).value]
        while self._accept(TokenType.DOT):
            path.append(self._take(TokenType.IDENT).value)

        operator = self._take(*_COMPARISONS)
        value = self._parse_list() if operator.type == TokenType.IN else self._parse_literal()
        return ComparisonExpr(FieldRef(tuple(path)), operator.value.lower(), value)

    def _parse_list(self) -> ListLiteral:
        self._take(TokenType.LBRACKET)
        if self._accept(TokenType.RBRACKET):
            return ListLiteral(())

        items = [self._parse_literal()]
        while self._accept(TokenType.COMMA):
            items.append(self._parse_literal())
        self._take(TokenType.RBRACKET)
        return ListLiteral(tuple(items))

    def _parse_literal(self) -> Literal:
        token = self._take(TokenType.STRING, TokenType.NUMBER, TokenType.BOOL, TokenType.NULL)
        if token.type == TokenType.STRING:
            return Literal(token.value)
        if token.type == TokenType.BOOL:
            return Literal(token.value == "true")
        if token.type == TokenType.NULL:
            return Literal(None)
        if "." in token.value:
            return Literal(float(token.value))

        try:
            return Literal(int(token.value))
        except ValueError:
            # The lexer has validated the digits. Decimal handles values over
            # Python's integer string conversion limit without changing it.
            return Literal(int(Decimal(token.value)))


def parse(source: str) -> Expr:
    return _Parser(tokenize(source)).parse()
