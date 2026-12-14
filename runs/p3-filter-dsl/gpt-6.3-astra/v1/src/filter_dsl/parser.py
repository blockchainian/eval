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
    TokenType.EQ,
    TokenType.NEQ,
    TokenType.LT,
    TokenType.LTE,
    TokenType.GT,
    TokenType.GTE,
    TokenType.IN,
    TokenType.CONTAINS,
}


def parse(source: str) -> Expr:
    parser = _Parser(tokenize(source))
    result = parser.parse_or()
    parser.expect(TokenType.EOF)
    return result


class _Parser:
    def __init__(self, tokens: list[Token]) -> None:
        self.tokens = tokens
        self.index = 0

    def accept(self, kind: TokenType) -> bool:
        if self.tokens[self.index].type is not kind:
            return False

        self.index += 1
        return True

    def expect(self, kind: TokenType) -> Token:
        token = self.tokens[self.index]
        if not self.accept(kind):
            raise ParseError(
                f"Expected {kind.value}, got {token.type.value}", token.position
            )
        return token

    def parse_or(self) -> Expr:
        expr = self.parse_and()
        while self.accept(TokenType.OR):
            expr = BinaryExpr("OR", expr, self.parse_and())
        return expr

    def parse_and(self) -> Expr:
        expr = self.parse_not()
        while self.accept(TokenType.AND):
            expr = BinaryExpr("AND", expr, self.parse_not())
        return expr

    def parse_not(self) -> Expr:
        if self.accept(TokenType.NOT):
            return UnaryExpr("NOT", self.parse_not())

        if self.accept(TokenType.LPAREN):
            expr = self.parse_or()
            self.expect(TokenType.RPAREN)
            return expr

        return self.parse_comparison()

    def parse_comparison(self) -> ComparisonExpr:
        path = [self.expect(TokenType.IDENT).value]
        while self.accept(TokenType.DOT):
            path.append(self.expect(TokenType.IDENT).value)

        operator = self.tokens[self.index]
        if operator.type not in _COMPARISONS:
            raise ParseError("Expected a comparison operator", operator.position)
        self.index += 1

        value = (
            self.parse_list() if operator.type is TokenType.IN else self.parse_literal()
        )
        return ComparisonExpr(FieldRef(tuple(path)), operator.value.lower(), value)

    def parse_list(self) -> ListLiteral:
        self.expect(TokenType.LBRACKET)
        if self.accept(TokenType.RBRACKET):
            return ListLiteral(())

        items = [self.parse_literal()]
        while self.accept(TokenType.COMMA):
            items.append(self.parse_literal())
        self.expect(TokenType.RBRACKET)
        return ListLiteral(tuple(items))

    def parse_literal(self) -> Literal:
        token = self.tokens[self.index]
        self.index += 1

        match token.type:
            case TokenType.STRING:
                return Literal(token.value)
            case TokenType.NUMBER:
                text = token.value
                return Literal(float(text) if "." in text else int(text))
            case TokenType.BOOL:
                return Literal(token.value == "true")
            case TokenType.NULL:
                return Literal(None)
            case _:
                raise ParseError("Expected a literal", token.position)
