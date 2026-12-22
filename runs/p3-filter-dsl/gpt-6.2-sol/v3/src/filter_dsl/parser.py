from collections.abc import Generator
from decimal import Decimal

from .ast_nodes import BinaryExpr, ComparisonExpr, Expr, FieldRef, ListLiteral, Literal, UnaryExpr
from .errors import ParseError
from .lexer import Token, TokenType, tokenize


_COMPARISON_TYPES = {
    TokenType.EQ, TokenType.NEQ, TokenType.LT, TokenType.LTE,
    TokenType.GT, TokenType.GTE, TokenType.IN, TokenType.CONTAINS,
}
_ExpressionRule = Generator[None, Expr, Expr]


class _Parser:
    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = iter(tokens)
        self._current = next(self._tokens)

    def parse(self) -> Expr:
        # Suspend the enclosing grammar rules while parsing a parenthesized expression.
        groups = [self._parse_or()]
        completed: Expr | None = None
        while groups:
            try:
                if completed is None:
                    next(groups[-1])
                else:
                    groups[-1].send(completed)
            except StopIteration as group:
                groups.pop()
                completed = group.value
            else:
                groups.append(self._parse_or())
                completed = None

        self._expect(TokenType.EOF)
        assert completed is not None
        return completed

    def _advance(self) -> Token:
        token = self._current
        if token.type is not TokenType.EOF:
            self._current = next(self._tokens)
        return token

    def _expect(self, token_type: TokenType) -> Token:
        if self._current.type is not token_type:
            raise ParseError(f"Expected {token_type.value}", self._current.position)
        return self._advance()

    def _parse_or(self) -> _ExpressionRule:
        left = yield from self._parse_and()
        while self._current.type is TokenType.OR:
            self._advance()
            right = yield from self._parse_and()
            left = BinaryExpr("OR", left, right)
        return left

    def _parse_and(self) -> _ExpressionRule:
        left = yield from self._parse_not()
        while self._current.type is TokenType.AND:
            self._advance()
            right = yield from self._parse_not()
            left = BinaryExpr("AND", left, right)
        return left

    def _parse_not(self) -> _ExpressionRule:
        count = 0
        while self._current.type is TokenType.NOT:
            self._advance()
            count += 1
        operand = yield from self._parse_primary()
        for _ in range(count):
            operand = UnaryExpr("NOT", operand)
        return operand

    def _parse_primary(self) -> _ExpressionRule:
        if self._current.type is TokenType.LPAREN:
            self._advance()
            expression = yield
            self._expect(TokenType.RPAREN)
            return expression
        return self._parse_comparison()

    def _parse_comparison(self) -> ComparisonExpr:
        path = [self._expect(TokenType.IDENT).value]
        while self._current.type is TokenType.DOT:
            self._advance()
            path.append(self._expect(TokenType.IDENT).value)

        if self._current.type not in _COMPARISON_TYPES:
            raise ParseError("Expected a comparison operator", self._current.position)
        operator = self._advance()
        if operator.type is TokenType.IN:
            rhs: Literal | ListLiteral = self._parse_list()
        else:
            rhs = self._parse_literal()
        return ComparisonExpr(FieldRef(tuple(path)), operator.value.lower(), rhs)

    def _parse_list(self) -> ListLiteral:
        self._expect(TokenType.LBRACKET)
        items: list[Literal] = []
        if self._current.type is not TokenType.RBRACKET:
            items.append(self._parse_literal())
            while self._current.type is TokenType.COMMA:
                self._advance()
                items.append(self._parse_literal())
        self._expect(TokenType.RBRACKET)
        return ListLiteral(tuple(items))

    def _parse_literal(self) -> Literal:
        token = self._current
        match token.type:
            case TokenType.STRING:
                literal = Literal(token.value)
            case TokenType.NUMBER:
                if "." in token.value:
                    literal = Literal(float(token.value))
                else:
                    try:
                        literal = Literal(int(token.value))
                    except ValueError:
                        # The lexer has validated the digits. Decimal bypasses Python's
                        # configurable limit on direct decimal string-to-int conversion.
                        literal = Literal(int(Decimal(token.value)))
            case TokenType.BOOL:
                literal = Literal(token.value == "true")
            case TokenType.NULL:
                literal = Literal(None)
            case _:
                raise ParseError("Expected a literal", token.position)
        self._advance()
        return literal


def parse(source: str) -> Expr:
    return _Parser(tokenize(source)).parse()
