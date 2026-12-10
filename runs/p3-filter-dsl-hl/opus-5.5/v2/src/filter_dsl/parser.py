"""Recursive-descent parser turning filter DSL source into a syntax tree."""

from filter_dsl.errors import FilterSyntaxError
from filter_dsl.lexer import tokenize
from filter_dsl.nodes import And, Comparison, Expression, Not, Operator, Or, Scalar
from filter_dsl.tokens import Token, TokenKind

SCALAR_OPERATORS: dict[TokenKind, Operator] = {
    TokenKind.EQ: Operator.EQ,
    TokenKind.NE: Operator.NE,
    TokenKind.LT: Operator.LT,
    TokenKind.LE: Operator.LE,
    TokenKind.GT: Operator.GT,
    TokenKind.GE: Operator.GE,
    TokenKind.CONTAINS: Operator.CONTAINS,
}

SCALAR_KINDS: frozenset[TokenKind] = frozenset(
    {TokenKind.STRING, TokenKind.NUMBER, TokenKind.TRUE, TokenKind.FALSE, TokenKind.NULL}
)


def parse(source: str) -> Expression:
    """Parse `source` into an expression tree or raise `FilterSyntaxError`."""
    parser = _Parser(tokenize(source))
    expression = parser.read_or()

    parser.expect(TokenKind.EOF, "expected end of input")
    return expression


class _Parser:
    """Cursor over a token list ending in EOF, with one method per grammar rule."""

    tokens: list[Token]
    index: int

    def __init__(self, tokens: list[Token]) -> None:
        self.tokens = tokens
        self.index = 0

    def peek(self) -> Token:
        return self.tokens[self.index]

    def advance(self) -> Token:
        token = self.tokens[self.index]
        if token.kind is not TokenKind.EOF:
            self.index += 1
        return token

    def expect(self, kind: TokenKind, message: str) -> Token:
        token = self.peek()
        if token.kind is not kind:
            raise _error(message, token)
        return self.advance()

    def read_or(self) -> Expression:
        expression = self.read_and()
        while self.peek().kind is TokenKind.OR:
            self.advance()
            expression = Or(expression, self.read_and())
        return expression

    def read_and(self) -> Expression:
        expression = self.read_not()
        while self.peek().kind is TokenKind.AND:
            self.advance()
            expression = And(expression, self.read_not())
        return expression

    def read_not(self) -> Expression:
        if self.peek().kind is TokenKind.NOT:
            self.advance()
            return Not(self.read_not())
        return self.read_primary()

    def read_primary(self) -> Expression:
        if self.peek().kind is not TokenKind.LPAREN:
            return self.read_comparison()

        self.advance()
        expression = self.read_or()

        self.expect(TokenKind.RPAREN, "expected ')'")
        return expression

    def read_comparison(self) -> Comparison:
        path = self.read_path()

        token = self.advance()
        if token.kind is TokenKind.IN:
            return Comparison(path, Operator.IN, self.read_list())
        if token.kind in SCALAR_OPERATORS:
            return Comparison(path, SCALAR_OPERATORS[token.kind], self.read_scalar())
        raise _error("expected a comparison operator", token)

    def read_path(self) -> tuple[str, ...]:
        names = [self.expect(TokenKind.IDENTIFIER, "expected a field name").text]
        while self.peek().kind is TokenKind.DOT:
            self.advance()
            names.append(self.expect(TokenKind.IDENTIFIER, "expected a field name").text)
        return tuple(names)

    def read_list(self) -> tuple[Scalar, ...]:
        self.expect(TokenKind.LBRACKET, "expected '[' after 'in'")
        if self.peek().kind is TokenKind.RBRACKET:
            self.advance()
            return ()

        values = [self.read_scalar()]
        while self.peek().kind is TokenKind.COMMA:
            self.advance()
            values.append(self.read_scalar())

        self.expect(TokenKind.RBRACKET, "expected ',' or ']'")
        return tuple(values)

    def read_scalar(self) -> Scalar:
        token = self.peek()
        if token.kind not in SCALAR_KINDS:
            raise _error("expected a string, number, true, false or null", token)
        return self.advance().value


def _error(message: str, token: Token) -> FilterSyntaxError:
    found = "end of input" if token.kind is TokenKind.EOF else repr(token.text)
    return FilterSyntaxError(f"{message}, found {found}", token.position)
