"""Recursive-descent parser for the filter DSL."""

from __future__ import annotations

from .ast_nodes import (
    BinaryNode,
    ComparisonNode,
    ComparisonOp,
    ExprNode,
    FieldPath,
    NotNode,
    Scalar,
)
from .errors import FilterSyntaxError
from .lexer import Token, TokenKind, tokenize

_COMPARISON_TOKENS: dict[TokenKind, ComparisonOp] = {
    TokenKind.EQ: "==",
    TokenKind.NE: "!=",
    TokenKind.LT: "<",
    TokenKind.LE: "<=",
    TokenKind.GT: ">",
    TokenKind.GE: ">=",
    TokenKind.IN: "in",
    TokenKind.CONTAINS: "contains",
}

_SCALAR_TOKEN_KINDS: frozenset[TokenKind] = frozenset(
    {
        TokenKind.STRING,
        TokenKind.INT,
        TokenKind.FLOAT,
        TokenKind.BOOL,
        TokenKind.NULL,
    }
)


class _Parser:
    """Stateful recursive-descent parser over a token stream."""

    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    @property
    def current(self) -> Token:
        return self._tokens[self._index]

    def advance(self) -> Token:
        token = self._tokens[self._index]
        self._index += 1
        return token

    def parse_or(self) -> ExprNode:
        node = self.parse_and()

        while self.current.kind is TokenKind.OR:
            self.advance()
            right = self.parse_and()
            node = BinaryNode(operator="OR", left=node, right=right)

        return node

    def parse_and(self) -> ExprNode:
        node = self.parse_not()

        while self.current.kind is TokenKind.AND:
            self.advance()
            right = self.parse_not()
            node = BinaryNode(operator="AND", left=node, right=right)

        return node

    def parse_not(self) -> ExprNode:
        if self.current.kind is TokenKind.NOT:
            self.advance()
            return NotNode(operand=self.parse_not())

        return self.parse_primary()

    def parse_primary(self) -> ExprNode:
        if self.current.kind is TokenKind.LPAREN:
            self.advance()
            expr = self.parse_or()

            if self.current.kind is not TokenKind.RPAREN:
                raise FilterSyntaxError("Expected ')'", self.current.position)

            self.advance()
            return expr

        return self.parse_comparison()

    def parse_comparison(self) -> ComparisonNode:
        path = self.parse_field_path()
        operator = self.parse_operator()

        if operator == "in":
            value: Scalar | tuple[Scalar, ...] = self.parse_list_literal()
        else:
            value = self.parse_scalar_literal()

        return ComparisonNode(path=path, operator=operator, value=value)

    def parse_field_path(self) -> FieldPath:
        token = self.current

        if token.kind is not TokenKind.IDENT or not isinstance(token.value, str):
            raise FilterSyntaxError("Expected field identifier", token.position)

        segments: list[str] = [token.value]
        self.advance()

        while self.current.kind is TokenKind.DOT:
            self.advance()
            segment = self.current

            if segment.kind is not TokenKind.IDENT or not isinstance(segment.value, str):
                raise FilterSyntaxError(
                    "Expected field identifier after '.'",
                    segment.position,
                )

            segments.append(segment.value)
            self.advance()

        return tuple(segments)

    def parse_operator(self) -> ComparisonOp:
        token = self.current
        operator = _COMPARISON_TOKENS.get(token.kind)

        if operator is None:
            raise FilterSyntaxError("Expected comparison operator", token.position)

        self.advance()
        return operator

    def parse_scalar_literal(self) -> Scalar:
        token = self.current

        if token.kind not in _SCALAR_TOKEN_KINDS:
            raise FilterSyntaxError("Expected scalar literal", token.position)

        self.advance()
        return token.value

    def parse_list_literal(self) -> tuple[Scalar, ...]:
        if self.current.kind is not TokenKind.LBRACKET:
            raise FilterSyntaxError("Expected '[' for 'in' list", self.current.position)

        self.advance()

        if self.current.kind is TokenKind.RBRACKET:
            self.advance()
            return ()

        items: list[Scalar] = [self.parse_scalar_literal()]

        while self.current.kind is TokenKind.COMMA:
            self.advance()
            items.append(self.parse_scalar_literal())

        if self.current.kind is not TokenKind.RBRACKET:
            raise FilterSyntaxError("Expected ',' or ']'", self.current.position)

        self.advance()
        return tuple(items)


def parse_expression(source: str) -> ExprNode:
    """Parse a filter DSL expression string into an immutable AST."""
    tokens = tokenize(source)
    parser = _Parser(tokens)

    if parser.current.kind is TokenKind.EOF:
        raise FilterSyntaxError("Empty filter expression", parser.current.position)

    node = parser.parse_or()

    if parser.current.kind is not TokenKind.EOF:
        raise FilterSyntaxError("Unexpected trailing token", parser.current.position)

    return node
