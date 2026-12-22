"""Iterative parser for the query filter DSL."""

from __future__ import annotations

from enum import Enum

from .ast_nodes import (
    FieldPath,
    FilterExpr,
    InComparisonExpr,
    LogicalExpr,
    LogicalOperator,
    NotExpr,
    ScalarComparisonExpr,
    ScalarComparisonOperator,
    ScalarLiteral,
)
from .errors import FilterSyntaxError
from .lexer import Token, TokenKind, tokenize

_SCALAR_TOKEN_KINDS = frozenset(
    (
        TokenKind.STRING,
        TokenKind.INT,
        TokenKind.FLOAT,
        TokenKind.BOOL,
        TokenKind.NULL,
    )
)

_SCALAR_COMPARISON_OPERATORS: dict[TokenKind, ScalarComparisonOperator] = {
    TokenKind.EQ: ScalarComparisonOperator.EQ,
    TokenKind.NE: ScalarComparisonOperator.NE,
    TokenKind.LT: ScalarComparisonOperator.LT,
    TokenKind.LE: ScalarComparisonOperator.LE,
    TokenKind.GT: ScalarComparisonOperator.GT,
    TokenKind.GE: ScalarComparisonOperator.GE,
    TokenKind.CONTAINS: ScalarComparisonOperator.CONTAINS,
}


class _ParserOp(Enum):
    LPAREN = "("
    NOT = "NOT"
    AND = "AND"
    OR = "OR"


class _TokenCursor:
    """Sequential cursor over a token stream."""

    __slots__ = ("_tokens", "_index")

    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    def peek(self) -> Token:
        return self._tokens[self._index]

    def advance(self) -> Token:
        token = self._tokens[self._index]
        if token.kind is not TokenKind.EOF:
            self._index += 1
        return token


def _parse_field_path(cursor: _TokenCursor) -> FieldPath:
    first = cursor.peek()
    if first.kind is not TokenKind.IDENT:
        raise FilterSyntaxError("Expected field identifier", first.offset)
    cursor.advance()

    segments: list[str] = [first.lexeme]

    while cursor.peek().kind is TokenKind.DOT:
        cursor.advance()
        segment_token = cursor.peek()
        if segment_token.kind is not TokenKind.IDENT:
            raise FilterSyntaxError(
                "Expected field identifier after '.'",
                segment_token.offset,
            )
        cursor.advance()
        segments.append(segment_token.lexeme)

    return FieldPath(tuple(segments))


def _parse_scalar_literal(cursor: _TokenCursor) -> ScalarLiteral:
    token = cursor.peek()
    if token.kind not in _SCALAR_TOKEN_KINDS:
        raise FilterSyntaxError("Expected scalar literal", token.offset)
    cursor.advance()
    return token.value


def _parse_literal_list(cursor: _TokenCursor) -> tuple[ScalarLiteral, ...]:
    open_bracket = cursor.peek()
    if open_bracket.kind is not TokenKind.LBRACKET:
        raise FilterSyntaxError("Expected '[' for 'in' operator", open_bracket.offset)
    cursor.advance()

    items: list[ScalarLiteral] = []

    if cursor.peek().kind is TokenKind.RBRACKET:
        cursor.advance()
        return ()

    while True:
        items.append(_parse_scalar_literal(cursor))
        next_token = cursor.peek()

        if next_token.kind is TokenKind.COMMA:
            cursor.advance()
            continue

        if next_token.kind is TokenKind.RBRACKET:
            cursor.advance()
            return tuple(items)

        raise FilterSyntaxError("Expected ',' or ']' in list literal", next_token.offset)


def _parse_comparison(cursor: _TokenCursor) -> ScalarComparisonExpr | InComparisonExpr:
    field = _parse_field_path(cursor)
    op_token = cursor.peek()

    if op_token.kind is TokenKind.IN:
        cursor.advance()
        candidates = _parse_literal_list(cursor)
        return InComparisonExpr(field, candidates)

    scalar_op = _SCALAR_COMPARISON_OPERATORS.get(op_token.kind)
    if scalar_op is not None:
        cursor.advance()
        literal = _parse_scalar_literal(cursor)
        return ScalarComparisonExpr(field, scalar_op, literal)

    raise FilterSyntaxError("Expected comparison operator", op_token.offset)


def _reduce_operator(op_stack: list[_ParserOp], value_stack: list[FilterExpr]) -> None:
    op = op_stack.pop()
    if op is _ParserOp.NOT:
        operand = value_stack.pop()
        value_stack.append(NotExpr(operand))
        return

    right = value_stack.pop()
    left = value_stack.pop()
    logical_op = LogicalOperator.AND if op is _ParserOp.AND else LogicalOperator.OR
    value_stack.append(LogicalExpr(logical_op, left, right))


def parse_expression(source: str) -> FilterExpr:
    """Parse a filter DSL expression string into an immutable AST."""
    tokens = tokenize(source)
    cursor = _TokenCursor(tokens)

    if cursor.peek().kind is TokenKind.EOF:
        raise FilterSyntaxError("Empty filter expression", cursor.peek().offset)

    op_stack: list[_ParserOp] = []
    value_stack: list[FilterExpr] = []
    expecting_operand = True

    while True:
        token = cursor.peek()

        if expecting_operand:
            if token.kind is TokenKind.NOT:
                op_stack.append(_ParserOp.NOT)
                cursor.advance()
                continue

            if token.kind is TokenKind.LPAREN:
                op_stack.append(_ParserOp.LPAREN)
                cursor.advance()
                continue

            if token.kind is TokenKind.IDENT:
                value_stack.append(_parse_comparison(cursor))
                expecting_operand = False
                continue

            raise FilterSyntaxError(
                "Expected field identifier, '(', or 'NOT'",
                token.offset,
            )

        # Reduce any unary NOT operators immediately bound to the operand just parsed.
        while op_stack and op_stack[-1] is _ParserOp.NOT:
            _reduce_operator(op_stack, value_stack)

        if token.kind is TokenKind.AND:
            while op_stack and op_stack[-1] is _ParserOp.AND:
                _reduce_operator(op_stack, value_stack)
            op_stack.append(_ParserOp.AND)
            cursor.advance()
            expecting_operand = True
            continue

        if token.kind is TokenKind.OR:
            while op_stack and op_stack[-1] in (_ParserOp.AND, _ParserOp.OR):
                _reduce_operator(op_stack, value_stack)
            op_stack.append(_ParserOp.OR)
            cursor.advance()
            expecting_operand = True
            continue

        if token.kind is TokenKind.RPAREN:
            while op_stack and op_stack[-1] is not _ParserOp.LPAREN:
                _reduce_operator(op_stack, value_stack)
            if not op_stack:
                raise FilterSyntaxError("Unexpected ')'", token.offset)
            op_stack.pop()
            cursor.advance()
            continue

        if token.kind is TokenKind.EOF:
            while op_stack:
                if op_stack[-1] is _ParserOp.LPAREN:
                    raise FilterSyntaxError("Unclosed '('", token.offset)
                _reduce_operator(op_stack, value_stack)
            return value_stack[0]

        raise FilterSyntaxError(f"Unexpected token {token.lexeme!r}", token.offset)
