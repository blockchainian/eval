"""AST definitions and recursive-descent parser for the query filter DSL."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal, TypeAlias

from .errors import FilterSyntaxError
from .lexer import Token, TokenKind, tokenize

ScalarLiteral: TypeAlias = str | int | float | bool | None
ComparisonOp: TypeAlias = Literal["==", "!=", "<", "<=", ">", ">=", "CONTAINS"]
LogicalOp: TypeAlias = Literal["AND", "OR"]


@dataclass(frozen=True, slots=True)
class ComparisonExpr:
    """Comparison of a dotted field path against a single scalar literal."""

    field_path: tuple[str, ...]
    operator: ComparisonOp
    value: ScalarLiteral


@dataclass(frozen=True, slots=True)
class InExpr:
    """Membership test of a dotted field path against a list of scalar literals."""

    field_path: tuple[str, ...]
    values: tuple[ScalarLiteral, ...]


@dataclass(frozen=True, slots=True)
class NotExpr:
    """Logical negation of an inner expression."""

    operand: Expr


@dataclass(frozen=True, slots=True)
class LogicalExpr:
    """Short-circuiting binary logical expression (AND / OR)."""

    operator: LogicalOp
    left: Expr
    right: Expr


Expr: TypeAlias = ComparisonExpr | InExpr | NotExpr | LogicalExpr

_SCALAR_KINDS: frozenset[TokenKind] = frozenset(
    (
        TokenKind.STRING,
        TokenKind.INT,
        TokenKind.FLOAT,
        TokenKind.TRUE,
        TokenKind.FALSE,
        TokenKind.NULL,
    )
)

_COMPARISON_OPS: dict[TokenKind, ComparisonOp] = {
    TokenKind.EQ: "==",
    TokenKind.NE: "!=",
    TokenKind.LT: "<",
    TokenKind.LE: "<=",
    TokenKind.GT: ">",
    TokenKind.GE: ">=",
    TokenKind.CONTAINS: "CONTAINS",
}


class _Parser:
    """Recursive-descent parser over a token stream."""

    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    def parse_or(self) -> Expr:
        """Parse left-associative OR expressions."""
        left = self.parse_and()

        while self._tokens[self._index].kind == TokenKind.OR:
            self._index += 1
            right = self.parse_and()
            left = LogicalExpr("OR", left, right)

        return left

    def parse_and(self) -> Expr:
        """Parse left-associative AND expressions."""
        left = self.parse_not()

        while self._tokens[self._index].kind == TokenKind.AND:
            self._index += 1
            right = self.parse_not()
            left = LogicalExpr("AND", left, right)

        return left

    def parse_not(self) -> Expr:
        """Parse right-recursive unary NOT expressions."""
        if self._tokens[self._index].kind == TokenKind.NOT:
            self._index += 1
            operand = self.parse_not()
            return NotExpr(operand)

        return self.parse_primary()

    def parse_primary(self) -> Expr:
        """Parse parenthesized expressions or atomic comparisons."""
        token = self._tokens[self._index]

        if token.kind == TokenKind.LPAREN:
            self._index += 1
            inner = self.parse_or()

            closing = self._tokens[self._index]
            if closing.kind != TokenKind.RPAREN:
                raise FilterSyntaxError("Expected ')'", closing.position)

            self._index += 1
            return inner

        if token.kind == TokenKind.IDENT:
            return self.parse_comparison()

        if token.kind == TokenKind.EOF:
            raise FilterSyntaxError("Unexpected end of input", token.position)

        raise FilterSyntaxError(
            f"Expected field identifier, '(', or 'NOT', got {token.kind.name}",
            token.position,
        )

    def parse_comparison(self) -> Expr:
        """Parse a field comparison or membership expression."""
        field_path = self.parse_field_path()
        op_token = self._tokens[self._index]

        if op_token.kind in _COMPARISON_OPS:
            operator = _COMPARISON_OPS[op_token.kind]
            self._index += 1
            literal = self.parse_scalar()
            return ComparisonExpr(field_path, operator, literal)

        if op_token.kind == TokenKind.IN:
            self._index += 1
            values = self.parse_literal_list()
            return InExpr(field_path, values)

        if op_token.kind == TokenKind.EOF:
            raise FilterSyntaxError(
                "Expected comparison operator",
                op_token.position,
            )

        raise FilterSyntaxError(
            f"Expected comparison operator, got {op_token.kind.name}",
            op_token.position,
        )

    def parse_field_path(self) -> tuple[str, ...]:
        """Parse a dot-separated path of non-keyword identifiers."""
        first = self._tokens[self._index]
        if first.kind != TokenKind.IDENT or not isinstance(first.value, str):
            raise FilterSyntaxError("Expected field identifier", first.position)

        segments: list[str] = [first.value]
        self._index += 1

        while self._tokens[self._index].kind == TokenKind.DOT:
            self._index += 1
            segment = self._tokens[self._index]

            if segment.kind != TokenKind.IDENT or not isinstance(segment.value, str):
                raise FilterSyntaxError(
                    "Expected field identifier after '.'",
                    segment.position,
                )

            segments.append(segment.value)
            self._index += 1

        return tuple(segments)

    def parse_scalar(self) -> ScalarLiteral:
        """Parse a single scalar literal token."""
        token = self._tokens[self._index]

        if token.kind not in _SCALAR_KINDS:
            if token.kind == TokenKind.EOF:
                raise FilterSyntaxError(
                    "Expected scalar literal, got end of input",
                    token.position,
                )

            raise FilterSyntaxError(
                f"Expected scalar literal, got {token.kind.name}",
                token.position,
            )

        self._index += 1
        return token.value

    def parse_literal_list(self) -> tuple[ScalarLiteral, ...]:
        """Parse a bracketed list of zero or more scalar literals."""
        opening = self._tokens[self._index]
        if opening.kind != TokenKind.LBRACKET:
            raise FilterSyntaxError(
                "Expected '[' after 'in'",
                opening.position,
            )

        self._index += 1
        items: list[ScalarLiteral] = []

        if self._tokens[self._index].kind == TokenKind.RBRACKET:
            self._index += 1
            return ()

        items.append(self.parse_scalar())

        while self._tokens[self._index].kind == TokenKind.COMMA:
            self._index += 1
            items.append(self.parse_scalar())

        closing = self._tokens[self._index]
        if closing.kind != TokenKind.RBRACKET:
            raise FilterSyntaxError(
                "Expected ',' or ']'",
                closing.position,
            )

        self._index += 1
        return tuple(items)

    def ensure_eof(self) -> None:
        """Verify that no trailing tokens remain after parsing."""
        token = self._tokens[self._index]
        if token.kind != TokenKind.EOF:
            raise FilterSyntaxError(
                f"Unexpected trailing token {token.kind.name}",
                token.position,
            )


def parse_expression(source: str) -> Expr:
    """Tokenize and parse a filter expression string into an immutable AST."""
    tokens = tokenize(source)
    parser = _Parser(tokens)

    expr = parser.parse_or()
    parser.ensure_eof()

    return expr
