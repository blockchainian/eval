from .ast_nodes import BinaryExpr, ComparisonExpr, Expr, FieldRef, ListLiteral, Literal, UnaryExpr
from .errors import ParseError
from .lexer import Token, TokenType, tokenize


_COMPARISONS = {
    TokenType.EQ: "==",
    TokenType.NEQ: "!=",
    TokenType.LT: "<",
    TokenType.LTE: "<=",
    TokenType.GT: ">",
    TokenType.GTE: ">=",
    TokenType.IN: "in",
    TokenType.CONTAINS: "contains",
}


def _parse_number(value: str) -> int | float:
    if "." in value:
        return float(value)

    try:
        return int(value)
    except ValueError:
        # The lexer validated the digits. Convert in chunks if Python limits
        # the length of a decimal-to-integer conversion.
        digits = value.removeprefix("-")
        result = 0
        for start in range(0, len(digits), 18):
            chunk = digits[start : start + 18]
            result = result * (10 ** len(chunk)) + int(chunk)

        return -result if value.startswith("-") else result


class _Parser:
    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    @property
    def _current(self) -> Token:
        return self._tokens[self._index]

    def _accept(self, token_type: TokenType) -> bool:
        if self._current.type is not token_type:
            return False

        self._index += 1
        return True

    def _expect(self, token_type: TokenType) -> Token:
        token = self._current
        if not self._accept(token_type):
            raise ParseError(f"Expected {token_type.value}, got {token.type.value}", token.position)

        return token

    def parse(self) -> Expr:
        expr = self._parse_or()
        self._expect(TokenType.EOF)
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

        token = self._current
        operator = _COMPARISONS.get(token.type)
        if operator is None:
            raise ParseError("Expected a comparison operator", token.position)
        self._index += 1

        value = self._parse_list() if operator == "in" else self._parse_literal()
        return ComparisonExpr(FieldRef(tuple(path)), operator, value)

    def _parse_list(self) -> ListLiteral:
        self._expect(TokenType.LBRACKET)
        if self._accept(TokenType.RBRACKET):
            return ListLiteral(())

        items = [self._parse_literal()]
        while self._accept(TokenType.COMMA):
            items.append(self._parse_literal())

        self._expect(TokenType.RBRACKET)
        return ListLiteral(tuple(items))

    def _parse_literal(self) -> Literal:
        token = self._current
        value: str | int | float | bool | None
        match token.type:
            case TokenType.STRING:
                value = token.value
            case TokenType.NUMBER:
                value = _parse_number(token.value)
            case TokenType.BOOL:
                value = token.value == "true"
            case TokenType.NULL:
                value = None
            case _:
                raise ParseError(f"Expected a literal, got {token.type.value}", token.position)

        self._index += 1
        return Literal(value)


def parse(source: str) -> Expr:
    return _Parser(tokenize(source)).parse()
