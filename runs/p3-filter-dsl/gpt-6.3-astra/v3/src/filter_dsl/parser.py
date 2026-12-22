from collections.abc import Generator
from decimal import Decimal

from .ast_nodes import (
    BinaryExpr, ComparisonExpr, Expr, FieldRef, ListLiteral, Literal, UnaryExpr,
)
from .errors import ParseError
from .lexer import Token, TokenType, tokenize


_COMPARISONS = {
    TokenType.EQ, TokenType.NEQ, TokenType.LT, TokenType.LTE,
    TokenType.GT, TokenType.GTE, TokenType.IN, TokenType.CONTAINS,
}

# Each parenthesized expression yields a child parser and receives its AST.
_ExpressionParser = Generator["_ExpressionParser", Expr, Expr]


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
            raise ParseError(f"Expected {kind.name}", token.position)
        return token

    def _literal(self) -> Literal:
        token = self._current
        if self._accept(TokenType.STRING):
            return Literal(token.value)
        if self._accept(TokenType.BOOL):
            return Literal(token.value == "true")
        if self._accept(TokenType.NULL):
            return Literal(None)
        if self._accept(TokenType.NUMBER):
            if "." in token.value:
                return Literal(float(token.value))
            # Decimal accepts integer strings beyond Python's int digit limit.
            return Literal(int(Decimal(token.value)))
        raise ParseError("Expected a literal", token.position)

    def _list_literal(self) -> ListLiteral:
        self._expect(TokenType.LBRACKET)
        if self._accept(TokenType.RBRACKET):
            return ListLiteral(())

        literals = [self._literal()]
        while self._accept(TokenType.COMMA):
            literals.append(self._literal())
        self._expect(TokenType.RBRACKET)
        return ListLiteral(tuple(literals))

    def _comparison(self) -> ComparisonExpr:
        path = [self._expect(TokenType.IDENT).value]
        while self._accept(TokenType.DOT):
            path.append(self._expect(TokenType.IDENT).value)

        operator = self._current
        if operator.type not in _COMPARISONS:
            raise ParseError("Expected a comparison operator", operator.position)
        self._index += 1

        rhs = self._list_literal() if operator.type == TokenType.IN else self._literal()
        return ComparisonExpr(FieldRef(tuple(path)), operator.value.lower(), rhs)

    def _not_expr(self) -> _ExpressionParser:
        negations = 0
        while self._accept(TokenType.NOT):
            negations += 1

        if self._accept(TokenType.LPAREN):
            operand = yield self._or_expr()
            self._expect(TokenType.RPAREN)
        else:
            operand = self._comparison()

        for _ in range(negations):
            operand = UnaryExpr("NOT", operand)
        return operand

    def _and_expr(self) -> _ExpressionParser:
        left = yield from self._not_expr()
        while self._accept(TokenType.AND):
            right = yield from self._not_expr()
            left = BinaryExpr("AND", left, right)
        return left

    def _or_expr(self) -> _ExpressionParser:
        left = yield from self._and_expr()
        while self._accept(TokenType.OR):
            right = yield from self._and_expr()
            left = BinaryExpr("OR", left, right)
        return left

    def parse(self) -> Expr:
        # Keep recursive descent across parentheses off the Python call stack.
        parents: list[_ExpressionParser] = []
        current = self._or_expr()
        child: Expr | None = None
        while True:
            try:
                nested = next(current) if child is None else current.send(child)
            except StopIteration as finished:
                if not parents:
                    self._expect(TokenType.EOF)
                    return finished.value
                child = finished.value
                current = parents.pop()
            else:
                parents.append(current)
                current = nested
                child = None


def parse(source: str) -> Expr:
    return _Parser(tokenize(source)).parse()
