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


_COMPARISONS = {
    TokenType.EQ, TokenType.NEQ, TokenType.LT, TokenType.LTE,
    TokenType.GT, TokenType.GTE, TokenType.IN, TokenType.CONTAINS,
}

# Each production yields at an opening parenthesis and receives the inner AST.
_Production = Generator[None, Expr, Expr]


def parse(source: str) -> Expr:
    return _Parser(tokenize(source)).parse_expression()


class _Parser:
    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    @property
    def _current(self) -> Token:
        return self._tokens[self._index]

    def _accept(self, kind: TokenType) -> bool:
        if self._current.type != kind:
            return False
        self._index += 1
        return True

    def _expect(self, kind: TokenType) -> Token:
        token = self._current
        if not self._accept(kind):
            raise ParseError(f"Expected {kind.value}, got {token.type.value}", token.position)
        return token

    def parse_expression(self) -> Expr:
        # Suspend the enclosing descent on a heap stack for arbitrarily deep groups.
        stack = [self._parse_or()]
        inner: Expr | None = None
        while True:
            try:
                if inner is None:
                    next(stack[-1])
                else:
                    stack[-1].send(inner)
            except StopIteration as finished:
                stack.pop()
                if not stack:
                    self._expect(TokenType.EOF)
                    return finished.value
                inner = finished.value
            else:
                stack.append(self._parse_or())
                inner = None

    def _parse_or(self) -> _Production:
        left = yield from self._parse_and()
        while self._accept(TokenType.OR):
            right = yield from self._parse_and()
            left = BinaryExpr("OR", left, right)
        return left

    def _parse_and(self) -> _Production:
        left = yield from self._parse_not()
        while self._accept(TokenType.AND):
            right = yield from self._parse_not()
            left = BinaryExpr("AND", left, right)
        return left

    def _parse_not(self) -> _Production:
        negations = 0
        while self._accept(TokenType.NOT):
            negations += 1

        if self._accept(TokenType.LPAREN):
            operand = yield
            self._expect(TokenType.RPAREN)
        else:
            operand = self._parse_comparison()

        for _ in range(negations):
            operand = UnaryExpr("NOT", operand)
        return operand

    def _parse_comparison(self) -> ComparisonExpr:
        path = [self._expect(TokenType.IDENT).value]
        while self._accept(TokenType.DOT):
            path.append(self._expect(TokenType.IDENT).value)

        operator = self._current
        if operator.type not in _COMPARISONS:
            raise ParseError("Expected a comparison operator", operator.position)
        self._index += 1

        rhs = self._parse_list() if operator.type == TokenType.IN else self._parse_literal()
        return ComparisonExpr(FieldRef(tuple(path)), operator.value.lower(), rhs)

    def _parse_list(self) -> ListLiteral:
        self._expect(TokenType.LBRACKET)
        if self._accept(TokenType.RBRACKET):
            return ListLiteral(())

        literals = [self._parse_literal()]
        while self._accept(TokenType.COMMA):
            literals.append(self._parse_literal())
        self._expect(TokenType.RBRACKET)
        return ListLiteral(tuple(literals))

    def _parse_literal(self) -> Literal:
        token = self._current
        if self._accept(TokenType.STRING):
            return Literal(token.value)
        if self._accept(TokenType.NULL):
            return Literal(None)
        if self._accept(TokenType.BOOL):
            return Literal(token.value == "true")
        if self._accept(TokenType.NUMBER):
            if "." in token.value:
                return Literal(float(token.value))
            try:
                return Literal(int(token.value))
            except ValueError:
                # Valid decimal tokens can exceed Python's int string digit limit.
                return Literal(int(Decimal(token.value)))
        raise ParseError("Expected a literal", token.position)
