"""Recursive-descent parser building a syntax tree from a filter expression.

Grammar, from lowest to highest precedence::

    expression := and_expr ("OR" and_expr)*
    and_expr   := not_expr ("AND" not_expr)*
    not_expr   := "NOT" not_expr | primary
    primary    := "(" expression ")" | comparison
    comparison := path operator scalar | path "IN" list
    path       := IDENTIFIER ("." IDENTIFIER)*
    list       := "[" (scalar ("," scalar)*)? "]"
"""

from typing import Final, cast

from .errors import FilterSyntaxError
from .lexer import Scalar, Token, TokenKind, tokenize
from .nodes import And, Comparison, Node, Not, Or
from .semantics import Operator

SCALAR_OPERATORS: Final[dict[TokenKind, Operator]] = {
    TokenKind.EQ: Operator.EQ,
    TokenKind.NE: Operator.NE,
    TokenKind.LT: Operator.LT,
    TokenKind.LE: Operator.LE,
    TokenKind.GT: Operator.GT,
    TokenKind.GE: Operator.GE,
    TokenKind.CONTAINS: Operator.CONTAINS,
}

SCALAR_KINDS: Final = frozenset(
    {TokenKind.STRING, TokenKind.NUMBER, TokenKind.TRUE, TokenKind.FALSE, TokenKind.NULL}
)


VALUE_KINDS: Final = frozenset({TokenKind.IDENTIFIER, TokenKind.STRING, TokenKind.NUMBER})


class Parser:
    """Single-use parser over the tokens of one expression."""

    def __init__(self, tokens: list[Token]) -> None:
        self.tokens = tokens
        self.index = 0

    @property
    def current(self) -> Token:
        return self.tokens[self.index]

    def advance(self) -> Token:
        token = self.current
        if token.kind is not TokenKind.END:
            self.index += 1
        return token

    def accept(self, kind: TokenKind) -> bool:
        if self.current.kind is kind:
            self.advance()
            return True
        return False

    def expect(self, kind: TokenKind, description: str) -> Token:
        if self.current.kind is not kind:
            raise self.error(f"expected {description}")
        return self.advance()

    def error(self, expectation: str) -> FilterSyntaxError:
        token = self.current
        if token.kind is TokenKind.END:
            found = token.kind.value
        elif token.kind in VALUE_KINDS:
            found = f"{token.kind.value} {token.value!r}"
        else:
            found = repr(token.kind.value)
        return FilterSyntaxError(f"{expectation}, found {found}", token.position)

    def parse(self) -> Node:
        node = self.parse_or()
        self.expect(TokenKind.END, "end of input")
        return node

    def parse_or(self) -> Node:
        node = self.parse_and()
        while self.accept(TokenKind.OR):
            node = Or(node, self.parse_and())
        return node

    def parse_and(self) -> Node:
        node = self.parse_not()
        while self.accept(TokenKind.AND):
            node = And(node, self.parse_not())
        return node

    def parse_not(self) -> Node:
        if self.accept(TokenKind.NOT):
            return Not(self.parse_not())
        return self.parse_primary()

    def parse_primary(self) -> Node:
        if self.accept(TokenKind.LPAREN):
            node = self.parse_or()
            self.expect(TokenKind.RPAREN, "')'")
            return node
        return self.parse_comparison()

    def parse_comparison(self) -> Comparison:
        path = self.parse_path()

        if self.accept(TokenKind.IN):
            return Comparison(path, Operator.IN, self.parse_list())

        op = SCALAR_OPERATORS.get(self.current.kind)
        if op is None:
            raise self.error("expected comparison operator")
        self.advance()
        return Comparison(path, op, self.parse_scalar())

    def parse_path(self) -> tuple[str, ...]:
        names = [self.expect_identifier()]
        while self.accept(TokenKind.DOT):
            names.append(self.expect_identifier())
        return tuple(names)

    def expect_identifier(self) -> str:
        return cast(str, self.expect(TokenKind.IDENTIFIER, "field name").value)

    def parse_list(self) -> tuple[Scalar, ...]:
        self.expect(TokenKind.LBRACKET, "'['")
        if self.accept(TokenKind.RBRACKET):
            return ()

        items = [self.parse_scalar()]
        while self.accept(TokenKind.COMMA):
            items.append(self.parse_scalar())
        self.expect(TokenKind.RBRACKET, "',' or ']'")
        return tuple(items)

    def parse_scalar(self) -> Scalar:
        if self.current.kind not in SCALAR_KINDS:
            raise self.error("expected literal value")
        return self.advance().value


def parse(text: str) -> Node:
    """Parse ``text`` into a syntax tree, raising ``FilterSyntaxError`` on bad input."""
    return Parser(tokenize(text)).parse()
