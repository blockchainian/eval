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

_COMPARISON_OPERATORS = {
    TokenType.EQ: "==",
    TokenType.NEQ: "!=",
    TokenType.LT: "<",
    TokenType.LTE: "<=",
    TokenType.GT: ">",
    TokenType.GTE: ">=",
    TokenType.IN: "in",
    TokenType.CONTAINS: "contains",
}


def _parse_integer(text: str) -> int:
    try:
        return int(text)
    except ValueError:
        # Keep valid literals independent of Python's decimal conversion limit.
        digits = text.removeprefix("-")
        value = 0
        for start in range(0, len(digits), 500):
            chunk = digits[start:start + 500]
            value = value * 10 ** len(chunk) + int(chunk)

        return -value if text.startswith("-") else value


class _Parser:
    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    def _peek(self) -> Token:
        return self._tokens[self._index]

    def _accept(self, kind: TokenType) -> bool:
        if self._peek().type != kind:
            return False

        self._index += 1
        return True

    def _expect(self, kind: TokenType) -> Token:
        token = self._peek()
        if not self._accept(kind):
            raise ParseError(f"Expected {kind.value}, found {token.type.value}", token.position)

        return token

    def _parse(self) -> Expr:
        expr = self._or_expr()
        self._expect(TokenType.EOF)
        return expr

    def _or_expr(self) -> Expr:
        expr = self._and_expr()
        while self._accept(TokenType.OR):
            expr = BinaryExpr("OR", expr, self._and_expr())

        return expr

    def _and_expr(self) -> Expr:
        expr = self._not_expr()
        while self._accept(TokenType.AND):
            expr = BinaryExpr("AND", expr, self._not_expr())

        return expr

    def _not_expr(self) -> Expr:
        if self._accept(TokenType.NOT):
            return UnaryExpr("NOT", self._not_expr())

        return self._primary()

    def _primary(self) -> Expr:
        if self._accept(TokenType.LPAREN):
            expr = self._or_expr()
            self._expect(TokenType.RPAREN)
            return expr

        return self._comparison()

    def _comparison(self) -> ComparisonExpr:
        path = [self._expect(TokenType.IDENT).value]
        while self._accept(TokenType.DOT):
            path.append(self._expect(TokenType.IDENT).value)

        token = self._peek()
        operator = _COMPARISON_OPERATORS.get(token.type)
        if operator is None:
            raise ParseError("Expected a comparison operator", token.position)

        self._index += 1
        value = self._list_literal() if operator == "in" else self._literal()
        return ComparisonExpr(FieldRef(tuple(path)), operator, value)

    def _list_literal(self) -> ListLiteral:
        self._expect(TokenType.LBRACKET)
        if self._accept(TokenType.RBRACKET):
            return ListLiteral(())

        items = [self._literal()]
        while self._accept(TokenType.COMMA):
            items.append(self._literal())

        self._expect(TokenType.RBRACKET)
        return ListLiteral(tuple(items))

    def _literal(self) -> Literal:
        token = self._peek()
        value: str | int | float | bool | None

        match token.type:
            case TokenType.STRING:
                value = token.value
            case TokenType.NUMBER:
                value = float(token.value) if "." in token.value else _parse_integer(token.value)
            case TokenType.BOOL:
                value = token.value == "true"
            case TokenType.NULL:
                value = None
            case _:
                raise ParseError("Expected a literal", token.position)

        self._index += 1
        return Literal(value)


def parse(source: str) -> Expr:
    return _Parser(tokenize(source))._parse()
