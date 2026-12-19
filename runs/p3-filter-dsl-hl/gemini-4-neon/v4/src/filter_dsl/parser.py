from __future__ import annotations

from filter_dsl.errors import FilterSyntaxError
from filter_dsl.lexer import Token, TokenType, tokenize
from filter_dsl.nodes import (
    ComparisonExpr,
    Expr,
    InExpr,
    LogicalExpr,
    LogicalOp,
    NotExpr,
    ScalarOp,
    ScalarValue,
)

_SCALAR_OPERATOR_MAP: dict[TokenType, ScalarOp] = {
    TokenType.EQ: ScalarOp.EQ,
    TokenType.NE: ScalarOp.NE,
    TokenType.LT: ScalarOp.LT,
    TokenType.LE: ScalarOp.LE,
    TokenType.GT: ScalarOp.GT,
    TokenType.GE: ScalarOp.GE,
    TokenType.CONTAINS: ScalarOp.CONTAINS,
}

_SCALAR_LITERAL_KINDS = frozenset(
    (
        TokenType.STRING,
        TokenType.INT,
        TokenType.FLOAT,
        TokenType.BOOL,
        TokenType.NULL,
    )
)


class _Parser:
    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    def parse(self) -> Expr:
        if self._current().kind is TokenType.EOF:
            raise FilterSyntaxError("Empty filter expression", self._current().position)

        expr = self._parse_or()

        if self._current().kind is not TokenType.EOF:
            token = self._current()
            raise FilterSyntaxError(
                f"Unexpected token {token.value!r}",
                token.position,
            )

        return expr

    def _current(self) -> Token:
        return self._tokens[self._index]

    def _advance(self) -> Token:
        token = self._tokens[self._index]
        if token.kind is not TokenType.EOF:
            self._index += 1
        return token

    def _parse_or(self) -> Expr:
        expr = self._parse_and()

        while self._current().kind is TokenType.OR:
            self._advance()
            right = self._parse_and()
            expr = LogicalExpr(LogicalOp.OR, expr, right)

        return expr

    def _parse_and(self) -> Expr:
        expr = self._parse_not()

        while self._current().kind is TokenType.AND:
            self._advance()
            right = self._parse_not()
            expr = LogicalExpr(LogicalOp.AND, expr, right)

        return expr

    def _parse_not(self) -> Expr:
        if self._current().kind is TokenType.NOT:
            self._advance()
            return NotExpr(self._parse_not())

        return self._parse_primary()

    def _parse_primary(self) -> Expr:
        token = self._current()

        if token.kind is TokenType.LPAREN:
            self._advance()
            expr = self._parse_or()
            if self._current().kind is not TokenType.RPAREN:
                raise FilterSyntaxError("Expected ')'", self._current().position)
            self._advance()
            return expr

        if token.kind is TokenType.IDENT:
            return self._parse_comparison()

        raise FilterSyntaxError(
            "Expected field identifier, 'NOT', or '('",
            token.position,
        )

    def _parse_comparison(self) -> ComparisonExpr | InExpr:
        path = self._parse_field_path()
        op_token = self._current()

        if op_token.kind is TokenType.IN:
            self._advance()
            values = self._parse_list_literal()
            return InExpr(path, values)

        scalar_op = _SCALAR_OPERATOR_MAP.get(op_token.kind)
        if scalar_op is not None:
            self._advance()
            value = self._parse_scalar_literal()
            return ComparisonExpr(path, scalar_op, value)

        raise FilterSyntaxError(
            "Expected comparison operator",
            op_token.position,
        )

    def _parse_field_path(self) -> tuple[str, ...]:
        first = self._advance()
        assert isinstance(first.value, str)
        segments: list[str] = [first.value]

        while self._current().kind is TokenType.DOT:
            self._advance()
            segment_token = self._current()
            if segment_token.kind is not TokenType.IDENT:
                raise FilterSyntaxError(
                    "Expected field identifier after '.'",
                    segment_token.position,
                )
            self._advance()
            assert isinstance(segment_token.value, str)
            segments.append(segment_token.value)

        return tuple(segments)

    def _parse_scalar_literal(self) -> ScalarValue:
        token = self._current()
        if token.kind not in _SCALAR_LITERAL_KINDS:
            raise FilterSyntaxError(
                "Expected scalar literal",
                token.position,
            )
        self._advance()
        return token.value

    def _parse_list_literal(self) -> tuple[ScalarValue, ...]:
        open_token = self._current()
        if open_token.kind is not TokenType.LBRACKET:
            raise FilterSyntaxError(
                "Expected '[' to start list literal",
                open_token.position,
            )
        self._advance()

        if self._current().kind is TokenType.RBRACKET:
            self._advance()
            return ()

        values: list[ScalarValue] = []
        while True:
            values.append(self._parse_scalar_literal())

            next_token = self._current()
            if next_token.kind is TokenType.COMMA:
                self._advance()
                continue

            if next_token.kind is TokenType.RBRACKET:
                self._advance()
                return tuple(values)

            raise FilterSyntaxError(
                "Expected ',' or ']'",
                next_token.position,
            )


def parse_expression(source: str) -> Expr:
    tokens = tokenize(source)
    return _Parser(tokens).parse()
