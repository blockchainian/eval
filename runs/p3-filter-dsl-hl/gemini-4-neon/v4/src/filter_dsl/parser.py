"""Iterative parser for the query filter DSL."""

from __future__ import annotations

from enum import Enum

from filter_dsl.ast import (
    AndNode,
    FilterExpr,
    MembershipNode,
    NotNode,
    OrNode,
    ScalarComparisonNode,
    ScalarComparisonOperator,
    ScalarValue,
)
from filter_dsl.errors import FilterSyntaxError
from filter_dsl.lexer import Token, TokenKind, tokenize

_SCALAR_LITERAL_KINDS: frozenset[TokenKind] = frozenset(
    {
        TokenKind.STRING,
        TokenKind.INT,
        TokenKind.FLOAT,
        TokenKind.TRUE,
        TokenKind.FALSE,
        TokenKind.NULL,
    }
)

_SCALAR_OPERATOR_MAP: dict[TokenKind, ScalarComparisonOperator] = {
    TokenKind.EQ: ScalarComparisonOperator.EQ,
    TokenKind.NE: ScalarComparisonOperator.NE,
    TokenKind.LT: ScalarComparisonOperator.LT,
    TokenKind.LE: ScalarComparisonOperator.LE,
    TokenKind.GT: ScalarComparisonOperator.GT,
    TokenKind.GE: ScalarComparisonOperator.GE,
    TokenKind.CONTAINS: ScalarComparisonOperator.CONTAINS,
}

_BINARY_PRECEDENCE: dict[TokenKind, int] = {
    TokenKind.OR: 1,
    TokenKind.AND: 2,
    TokenKind.NOT: 3,
}


class _ParseState(Enum):
    EXPECT_OPERAND = "EXPECT_OPERAND"
    EXPECT_OPERATOR = "EXPECT_OPERATOR"


class _FilterParser:
    """Iterative shunting-yard parser with atomic comparison parsing."""

    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._cursor = 0

    def parse(self) -> FilterExpr:
        operand_stack: list[FilterExpr] = []
        operator_stack: list[Token] = []
        state = _ParseState.EXPECT_OPERAND

        while True:
            token = self._peek()

            if state is _ParseState.EXPECT_OPERAND:
                if token.kind is TokenKind.LPAREN:
                    operator_stack.append(self._advance())
                    continue

                if token.kind is TokenKind.NOT:
                    operator_stack.append(self._advance())
                    continue

                if token.kind is TokenKind.IDENT:
                    operand_stack.append(self._parse_comparison())
                    state = _ParseState.EXPECT_OPERATOR
                    continue

                if token.kind is TokenKind.EOF:
                    if not operand_stack and not operator_stack:
                        raise FilterSyntaxError("Empty filter expression", token.offset)
                    raise FilterSyntaxError("Expected filter expression", token.offset)

                raise FilterSyntaxError(
                    f"Unexpected token {token.lexeme!r}",
                    token.offset,
                )

            # state is _ParseState.EXPECT_OPERATOR
            if token.kind is TokenKind.RPAREN:
                self._advance()
                self._reduce_until_lparen(operand_stack, operator_stack, token.offset)
                continue

            if token.kind in (TokenKind.AND, TokenKind.OR):
                incoming_precedence = _BINARY_PRECEDENCE[token.kind]
                while (
                    operator_stack
                    and operator_stack[-1].kind is not TokenKind.LPAREN
                    and _BINARY_PRECEDENCE[operator_stack[-1].kind] >= incoming_precedence
                ):
                    self._apply_operator(operand_stack, operator_stack.pop())

                operator_stack.append(self._advance())
                state = _ParseState.EXPECT_OPERAND
                continue

            if token.kind is TokenKind.EOF:
                break

            raise FilterSyntaxError(
                f"Unexpected token {token.lexeme!r}",
                token.offset,
            )

        # Drain remaining operators at EOF
        eof_offset = self._peek().offset
        while operator_stack:
            operator_token = operator_stack.pop()
            if operator_token.kind is TokenKind.LPAREN:
                raise FilterSyntaxError("Unclosed parenthesis", eof_offset)
            self._apply_operator(operand_stack, operator_token)

        return operand_stack[0]

    def _peek(self) -> Token:
        return self._tokens[self._cursor]

    def _advance(self) -> Token:
        token = self._tokens[self._cursor]
        self._cursor += 1
        return token

    def _reduce_until_lparen(
        self,
        operand_stack: list[FilterExpr],
        operator_stack: list[Token],
        rparen_offset: int,
    ) -> None:
        while operator_stack:
            top = operator_stack.pop()
            if top.kind is TokenKind.LPAREN:
                return
            self._apply_operator(operand_stack, top)

        raise FilterSyntaxError("Unmatched closing parenthesis", rparen_offset)

    def _apply_operator(
        self,
        operand_stack: list[FilterExpr],
        operator_token: Token,
    ) -> None:
        if operator_token.kind is TokenKind.NOT:
            operand = operand_stack.pop()
            operand_stack.append(NotNode(operand))
            return

        right = operand_stack.pop()
        left = operand_stack.pop()
        if operator_token.kind is TokenKind.AND:
            operand_stack.append(AndNode(left, right))
        else:
            operand_stack.append(OrNode(left, right))

    def _parse_comparison(self) -> ScalarComparisonNode | MembershipNode:
        field_path = self._parse_field_path()
        operator_token = self._peek()

        scalar_operator = _SCALAR_OPERATOR_MAP.get(operator_token.kind)
        if scalar_operator is not None:
            self._advance()
            literal = self._parse_scalar_literal()
            return ScalarComparisonNode(field_path, scalar_operator, literal)

        if operator_token.kind is TokenKind.IN:
            self._advance()
            literals = self._parse_literal_list()
            return MembershipNode(field_path, literals)

        raise FilterSyntaxError("Expected comparison operator", operator_token.offset)

    def _parse_field_path(self) -> tuple[str, ...]:
        first_segment = self._advance()
        segments = [first_segment.lexeme]

        while self._peek().kind is TokenKind.DOT:
            self._advance()
            next_token = self._peek()
            if next_token.kind is not TokenKind.IDENT:
                raise FilterSyntaxError(
                    "Expected field identifier after '.'",
                    next_token.offset,
                )
            segments.append(self._advance().lexeme)

        return tuple(segments)

    def _parse_scalar_literal(self) -> ScalarValue:
        token = self._peek()
        if token.kind not in _SCALAR_LITERAL_KINDS:
            raise FilterSyntaxError("Expected scalar literal", token.offset)
        self._advance()
        return token.literal

    def _parse_literal_list(self) -> tuple[ScalarValue, ...]:
        open_bracket = self._peek()
        if open_bracket.kind is not TokenKind.LBRACKET:
            raise FilterSyntaxError(
                "Expected '[' after 'in'",
                open_bracket.offset,
            )
        self._advance()

        if self._peek().kind is TokenKind.RBRACKET:
            self._advance()
            return ()

        elements: list[ScalarValue] = []
        while True:
            elements.append(self._parse_scalar_literal())

            separator = self._peek()
            if separator.kind is TokenKind.COMMA:
                self._advance()
                continue

            if separator.kind is TokenKind.RBRACKET:
                self._advance()
                return tuple(elements)

            raise FilterSyntaxError("Expected ',' or ']'", separator.offset)


def parse_expression(source: str) -> FilterExpr:
    """Tokenize and parse a filter DSL string into an immutable AST."""
    tokens = tokenize(source)
    return _FilterParser(tokens).parse()
