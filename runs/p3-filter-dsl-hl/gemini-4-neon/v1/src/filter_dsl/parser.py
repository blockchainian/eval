from __future__ import annotations

from dataclasses import dataclass

from filter_dsl.ast import (
    AndExpression,
    FilterExpression,
    MembershipComparison,
    NotExpression,
    OrExpression,
    ScalarComparison,
    ScalarOperator,
    ScalarValue,
)
from filter_dsl.errors import FilterSyntaxError
from filter_dsl.lexer import Token, TokenKind, tokenize

_SCALAR_TOKEN_KINDS: frozenset[TokenKind] = frozenset(
    {
        TokenKind.STRING,
        TokenKind.INT,
        TokenKind.FLOAT,
        TokenKind.BOOL,
        TokenKind.NULL,
    }
)

_TOKEN_TO_SCALAR_OPERATOR: dict[TokenKind, ScalarOperator] = {
    TokenKind.EQ: ScalarOperator.EQ,
    TokenKind.NE: ScalarOperator.NE,
    TokenKind.LT: ScalarOperator.LT,
    TokenKind.LE: ScalarOperator.LE,
    TokenKind.GT: ScalarOperator.GT,
    TokenKind.GE: ScalarOperator.GE,
    TokenKind.CONTAINS: ScalarOperator.CONTAINS,
}


@dataclass(frozen=True, slots=True)
class _ParenFrame:
    """Saved operator state for an open parenthesized sub-expression."""

    pending_or: FilterExpression | None
    pending_and: FilterExpression | None
    leading_not_count: int


class _TokenCursor:
    """Sequential cursor over a token stream produced by the lexer."""

    def __init__(self, tokens: list[Token]) -> None:
        self._tokens: list[Token] = tokens
        self._index: int = 0

    def peek(self) -> Token:
        return self._tokens[self._index]

    def advance(self) -> Token:
        token = self._tokens[self._index]
        if token.kind is not TokenKind.EOF:
            self._index += 1
        return token


def parse_filter(source: str) -> FilterExpression:
    """Parse a filter DSL expression string into an immutable AST."""
    tokens = tokenize(source)
    cursor = _TokenCursor(tokens)

    if cursor.peek().kind is TokenKind.EOF:
        raise FilterSyntaxError("Empty filter expression", cursor.peek().offset)

    paren_frames: list[_ParenFrame] = []
    pending_or: FilterExpression | None = None
    pending_and: FilterExpression | None = None

    while True:
        # Step 1: Parse leading unary NOT operators and either '(' or an atomic comparison.
        leading_not_count = 0
        while cursor.peek().kind is TokenKind.NOT:
            cursor.advance()
            leading_not_count += 1

        if cursor.peek().kind is TokenKind.LPAREN:
            cursor.advance()
            paren_frames.append(
                _ParenFrame(
                    pending_or=pending_or,
                    pending_and=pending_and,
                    leading_not_count=leading_not_count,
                )
            )
            pending_or = None
            pending_and = None
            continue

        node: FilterExpression = _parse_comparison(cursor)
        node = _wrap_not_expressions(node, leading_not_count)

        # Step 2: Fold completed operand with pending AND/OR and close any parentheses.
        while True:
            if pending_and is not None:
                node = AndExpression(left=pending_and, right=node)
                pending_and = None

            next_token = cursor.peek()

            if next_token.kind is TokenKind.AND:
                cursor.advance()
                pending_and = node
                break

            if next_token.kind is TokenKind.OR:
                if pending_or is not None:
                    node = OrExpression(left=pending_or, right=node)
                cursor.advance()
                pending_or = node
                break

            if next_token.kind is TokenKind.RPAREN:
                if not paren_frames:
                    raise FilterSyntaxError("Unexpected ')'", next_token.offset)
                if pending_or is not None:
                    node = OrExpression(left=pending_or, right=node)
                cursor.advance()
                frame = paren_frames.pop()
                pending_or = frame.pending_or
                pending_and = frame.pending_and
                node = _wrap_not_expressions(node, frame.leading_not_count)
                continue

            if next_token.kind is TokenKind.EOF:
                if paren_frames:
                    raise FilterSyntaxError("Expected ')' before end of input", next_token.offset)
                if pending_or is not None:
                    node = OrExpression(left=pending_or, right=node)
                return node

            raise FilterSyntaxError(
                f"Unexpected token {next_token.lexeme!r}",
                next_token.offset,
            )


def _wrap_not_expressions(expression: FilterExpression, count: int) -> FilterExpression:
    wrapped = expression
    for _ in range(count):
        wrapped = NotExpression(operand=wrapped)
    return wrapped


def _parse_comparison(cursor: _TokenCursor) -> ScalarComparison | MembershipComparison:
    field_path = _parse_field_path(cursor)
    operator_token = cursor.peek()

    if operator_token.kind is TokenKind.IN:
        cursor.advance()
        candidates = _parse_literal_list(cursor)
        return MembershipComparison(field_path=field_path, candidates=candidates)

    scalar_operator = _TOKEN_TO_SCALAR_OPERATOR.get(operator_token.kind)
    if scalar_operator is None:
        raise FilterSyntaxError(
            _describe_expected("comparison operator", operator_token),
            operator_token.offset,
        )

    cursor.advance()
    literal_value = _parse_scalar_literal(cursor)
    return ScalarComparison(
        field_path=field_path,
        operator=scalar_operator,
        literal=literal_value,
    )


def _parse_field_path(cursor: _TokenCursor) -> tuple[str, ...]:
    first_token = cursor.peek()
    if first_token.kind is not TokenKind.IDENT:
        raise FilterSyntaxError(
            _describe_expected("field identifier", first_token),
            first_token.offset,
        )
    cursor.advance()

    segments: list[str] = [first_token.lexeme]

    while cursor.peek().kind is TokenKind.DOT:
        cursor.advance()
        segment_token = cursor.peek()
        if segment_token.kind is not TokenKind.IDENT:
            raise FilterSyntaxError(
                _describe_expected("field identifier after '.'", segment_token),
                segment_token.offset,
            )
        cursor.advance()
        segments.append(segment_token.lexeme)

    return tuple(segments)


def _parse_scalar_literal(cursor: _TokenCursor) -> ScalarValue:
    token = cursor.peek()
    if token.kind not in _SCALAR_TOKEN_KINDS:
        raise FilterSyntaxError(
            _describe_expected("scalar literal", token),
            token.offset,
        )
    cursor.advance()
    return token.value


def _parse_literal_list(cursor: _TokenCursor) -> tuple[ScalarValue, ...]:
    open_bracket = cursor.peek()
    if open_bracket.kind is not TokenKind.LBRACKET:
        raise FilterSyntaxError(
            _describe_expected("'[' for 'in' list", open_bracket),
            open_bracket.offset,
        )
    cursor.advance()

    if cursor.peek().kind is TokenKind.RBRACKET:
        cursor.advance()
        return ()

    candidates: list[ScalarValue] = []
    while True:
        candidates.append(_parse_scalar_literal(cursor))
        separator = cursor.peek()

        if separator.kind is TokenKind.COMMA:
            cursor.advance()
            continue

        if separator.kind is TokenKind.RBRACKET:
            cursor.advance()
            return tuple(candidates)

        raise FilterSyntaxError(
            _describe_expected("',' or ']'", separator),
            separator.offset,
        )


def _describe_expected(expected: str, actual: Token) -> str:
    if actual.kind is TokenKind.EOF:
        return f"Expected {expected}, got end of input"
    return f"Expected {expected}, got {actual.lexeme!r}"
