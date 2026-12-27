from collections.abc import Generator
from decimal import Decimal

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


def parse(source: str) -> Expr:
    parser = _FilterParser(tokenize(source))

    # Each parenthesis suspends the enclosing expression. Keep these frames
    # on a list so nesting depth is independent of Python's recursion limit.
    groups = [parser.parse_or()]
    result: Expr | None = None
    while True:
        try:
            if result is None:
                next(groups[-1])
            else:
                groups[-1].send(result)
        except StopIteration as done:
            result = done.value
            groups.pop()
            if not groups:
                break
        else:
            groups.append(parser.parse_or())
            result = None

    parser.expect(TokenType.EOF)
    return result


_ExpressionParser = Generator[None, Expr, Expr]
_COMPARISON_TYPES = {
    TokenType.EQ, TokenType.NEQ, TokenType.LT, TokenType.LTE,
    TokenType.GT, TokenType.GTE, TokenType.IN, TokenType.CONTAINS,
}


class _FilterParser:
    def __init__(self, tokens: list[Token]) -> None:
        self.tokens = tokens
        self.index = 0

    @property
    def current(self) -> Token:
        return self.tokens[self.index]

    def accept(self, kind: TokenType) -> bool:
        if self.current.type != kind:
            return False
        self.index += 1
        return True

    def expect(self, kind: TokenType) -> Token:
        token = self.current
        if not self.accept(kind):
            raise ParseError(f"Expected {kind.value}", token.position)
        return token

    def parse_or(self) -> _ExpressionParser:
        left = yield from self.parse_and()
        while self.accept(TokenType.OR):
            right = yield from self.parse_and()
            left = BinaryExpr("OR", left, right)
        return left

    def parse_and(self) -> _ExpressionParser:
        left = yield from self.parse_not()
        while self.accept(TokenType.AND):
            right = yield from self.parse_not()
            left = BinaryExpr("AND", left, right)
        return left

    def parse_not(self) -> _ExpressionParser:
        not_count = 0
        while self.accept(TokenType.NOT):
            not_count += 1

        if self.accept(TokenType.LPAREN):
            operand = yield
            self.expect(TokenType.RPAREN)
        else:
            operand = self.parse_comparison()

        for _ in range(not_count):
            operand = UnaryExpr("NOT", operand)
        return operand

    def parse_comparison(self) -> ComparisonExpr:
        path = [self.expect(TokenType.IDENT).value]
        while self.accept(TokenType.DOT):
            path.append(self.expect(TokenType.IDENT).value)

        operator = self.current
        if operator.type not in _COMPARISON_TYPES:
            raise ParseError("Expected comparison operator", operator.position)
        self.index += 1

        rhs = self.parse_list() if operator.type == TokenType.IN else self.parse_literal()
        return ComparisonExpr(FieldRef(tuple(path)), operator.value.lower(), rhs)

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
        token = self.current
        self.index += 1
        match token.type:
            case TokenType.STRING:
                return Literal(token.value)
            case TokenType.BOOL:
                return Literal(token.value == "true")
            case TokenType.NULL:
                return Literal(None)
            case TokenType.NUMBER:
                if "." in token.value:
                    return Literal(float(token.value))
                try:
                    return Literal(int(token.value))
                except ValueError:
                    # Long integers can exceed Python's decimal string limit.
                    return Literal(int(Decimal(token.value)))
            case _:
                raise ParseError("Expected literal", token.position)
