from __future__ import annotations

from filter_dsl.ast_nodes import (
    AndExpr,
    ComparisonExpr,
    ComparisonOp,
    Expr,
    NotExpr,
    OrExpr,
    ScalarValue,
)
from filter_dsl.errors import FilterSyntaxError
from filter_dsl.lexer import Token, TokenKind, tokenize

_COMPARISON_OPS: dict[TokenKind, ComparisonOp] = {
    TokenKind.EQ: "==",
    TokenKind.NEQ: "!=",
    TokenKind.LT: "<",
    TokenKind.LTE: "<=",
    TokenKind.GT: ">",
    TokenKind.GTE: ">=",
    TokenKind.IN: "in",
    TokenKind.CONTAINS: "contains",
}

_SCALAR_KINDS: frozenset[TokenKind] = frozenset(
    {
        TokenKind.STRING,
        TokenKind.INT,
        TokenKind.FLOAT,
        TokenKind.BOOL,
        TokenKind.NULL,
    }
)


class _Parser:
    """Recursive-descent parser for the query filter DSL."""

    __slots__ = ("_tokens", "_pos")

    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._pos = 0

    def parse(self) -> Expr:
        first = self._peek()
        if first.kind is TokenKind.EOF:
            raise FilterSyntaxError("Expected filter expression", first.offset)

        expr = self._parse_or()

        trailing = self._peek()
        if trailing.kind is not TokenKind.EOF:
            raise FilterSyntaxError(
                f"Unexpected token {trailing.kind.value}",
                trailing.offset,
            )

        return expr

    def _peek(self) -> Token:
        return self._tokens[self._pos]

    def _advance(self) -> Token:
        token = self._tokens[self._pos]
        self._pos += 1
        return token

    def _parse_or(self) -> Expr:
        left = self._parse_and()

        while self._peek().kind is TokenKind.OR:
            self._advance()
            right = self._parse_and()
            left = OrExpr(left=left, right=right)

        return left

    def _parse_and(self) -> Expr:
        left = self._parse_not()

        while self._peek().kind is TokenKind.AND:
            self._advance()
            right = self._parse_not()
            left = AndExpr(left=left, right=right)

        return left

    def _parse_not(self) -> Expr:
        if self._peek().kind is TokenKind.NOT:
            self._advance()
            operand = self._parse_not()
            return NotExpr(operand=operand)

        return self._parse_primary()

    def _parse_primary(self) -> Expr:
        token = self._peek()

        if token.kind is TokenKind.LPAREN:
            self._advance()
            expr = self._parse_or()

            closing = self._peek()
            if closing.kind is not TokenKind.RPAREN:
                raise FilterSyntaxError("Expected ')'", closing.offset)

            self._advance()
            return expr

        return self._parse_comparison()

    def _parse_comparison(self) -> ComparisonExpr:
        path = self._parse_field_path()

        op_token = self._peek()
        op = _COMPARISON_OPS.get(op_token.kind)
        if op is None:
            raise FilterSyntaxError(
                f"Expected comparison operator, got {op_token.kind.value}",
                op_token.offset,
            )

        self._advance()

        if op == "in":
            value: ScalarValue | tuple[ScalarValue, ...] = self._parse_list()
        else:
            value = self._parse_scalar()

        return ComparisonExpr(path=path, op=op, value=value)

    def _parse_field_path(self) -> tuple[str, ...]:
        segments = [self._consume_ident()]

        while self._peek().kind is TokenKind.DOT:
            self._advance()
            segments.append(self._consume_ident())

        return tuple(segments)

    def _consume_ident(self) -> str:
        token = self._peek()
        if token.kind is not TokenKind.IDENT or not isinstance(token.value, str):
            raise FilterSyntaxError(
                f"Expected field identifier, got {token.kind.value}",
                token.offset,
            )

        self._advance()
        return token.value

    def _parse_scalar(self) -> ScalarValue:
        token = self._peek()
        if token.kind not in _SCALAR_KINDS:
            raise FilterSyntaxError(
                f"Expected scalar literal, got {token.kind.value}",
                token.offset,
            )

        self._advance()
        return token.value

    def _parse_list(self) -> tuple[ScalarValue, ...]:
        opening = self._peek()
        if opening.kind is not TokenKind.LBRACKET:
            raise FilterSyntaxError(
                f"Expected '[' for 'in' list, got {opening.kind.value}",
                opening.offset,
            )

        self._advance()

        if self._peek().kind is TokenKind.RBRACKET:
            self._advance()
            return ()

        items = [self._parse_scalar()]

        while self._peek().kind is TokenKind.COMMA:
            self._advance()
            items.append(self._parse_scalar())

        closing = self._peek()
        if closing.kind is not TokenKind.RBRACKET:
            raise FilterSyntaxError("Expected ']'", closing.offset)

        self._advance()
        return tuple(items)


def parse_filter(source: str) -> Expr:
    """Parse a filter DSL expression string into an immutable AST."""
    tokens = tokenize(source)
    return _Parser(tokens).parse()
