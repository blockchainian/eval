"""Recursive-descent parser building a syntax tree from filter source text.

Grammar, from lowest to highest precedence:

    expression  := and_expr ("OR" and_expr)*
    and_expr    := not_expr ("AND" not_expr)*
    not_expr    := "NOT" not_expr | primary
    primary     := "(" expression ")" | comparison
    comparison  := path scalar_op scalar | path "IN" list
    path        := IDENTIFIER ("." IDENTIFIER)*
    list        := "[" (scalar ("," scalar)*)? "]"
"""

from .errors import FilterSyntaxError
from .lexer import Token, TokenKind, tokenize
from .nodes import And, Comparison, Expression, Not, Operator, Or, Scalar

_SCALAR_OPERATORS: dict[TokenKind, Operator] = {
    TokenKind.EQ: Operator.EQ,
    TokenKind.NE: Operator.NE,
    TokenKind.LT: Operator.LT,
    TokenKind.LE: Operator.LE,
    TokenKind.GT: Operator.GT,
    TokenKind.GE: Operator.GE,
    TokenKind.CONTAINS: Operator.CONTAINS,
}

_SCALAR_KINDS = frozenset(
    {TokenKind.STRING, TokenKind.NUMBER, TokenKind.TRUE, TokenKind.FALSE, TokenKind.NULL}
)


class _Parser:
    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    def parse(self) -> Expression:
        first = self._peek()
        if first.kind is TokenKind.EOF:
            raise FilterSyntaxError("Empty filter expression", first.position)

        expression = self._parse_or()

        trailing = self._peek()
        if trailing.kind is not TokenKind.EOF:
            raise FilterSyntaxError("Unexpected trailing token", trailing.position)
        return expression

    def _peek(self) -> Token:
        return self._tokens[self._index]

    def _advance(self) -> Token:
        token = self._tokens[self._index]
        if token.kind is not TokenKind.EOF:
            self._index += 1
        return token

    def _expect(self, kind: TokenKind, description: str) -> Token:
        token = self._peek()
        if token.kind is not kind:
            raise FilterSyntaxError(f"Expected {description}", token.position)
        return self._advance()

    def _parse_or(self) -> Expression:
        expression = self._parse_and()
        while self._peek().kind is TokenKind.OR:
            self._advance()
            expression = Or(expression, self._parse_and())
        return expression

    def _parse_and(self) -> Expression:
        expression = self._parse_not()
        while self._peek().kind is TokenKind.AND:
            self._advance()
            expression = And(expression, self._parse_not())
        return expression

    def _parse_not(self) -> Expression:
        if self._peek().kind is TokenKind.NOT:
            self._advance()
            return Not(self._parse_not())
        return self._parse_primary()

    def _parse_primary(self) -> Expression:
        if self._peek().kind is TokenKind.LPAREN:
            self._advance()
            expression = self._parse_or()
            self._expect(TokenKind.RPAREN, "')'")
            return expression
        return self._parse_comparison()

    def _parse_comparison(self) -> Comparison:
        path = self._parse_path()

        token = self._advance()
        if token.kind is TokenKind.IN:
            return Comparison(path, Operator.IN, self._parse_list())

        operator = _SCALAR_OPERATORS.get(token.kind)
        if operator is None:
            raise FilterSyntaxError("Expected comparison operator", token.position)
        return Comparison(path, operator, self._parse_scalar())

    def _parse_path(self) -> tuple[str, ...]:
        parts = [self._parse_identifier()]
        while self._peek().kind is TokenKind.DOT:
            self._advance()
            parts.append(self._parse_identifier())
        return tuple(parts)

    def _parse_identifier(self) -> str:
        token = self._expect(TokenKind.IDENTIFIER, "field name")
        assert isinstance(token.value, str)
        return token.value

    def _parse_scalar(self) -> Scalar:
        token = self._peek()
        if token.kind not in _SCALAR_KINDS:
            raise FilterSyntaxError("Expected scalar literal", token.position)
        return self._advance().value

    def _parse_list(self) -> tuple[Scalar, ...]:
        self._expect(TokenKind.LBRACKET, "'['")

        items: list[Scalar] = []
        if self._peek().kind is not TokenKind.RBRACKET:
            items.append(self._parse_scalar())
            while self._peek().kind is TokenKind.COMMA:
                self._advance()
                items.append(self._parse_scalar())

        self._expect(TokenKind.RBRACKET, "']'")
        return tuple(items)


def parse(source: str) -> Expression:
    """Parse filter source text into a syntax tree, raising FilterSyntaxError."""
    return _Parser(tokenize(source)).parse()
