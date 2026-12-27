import re
from collections.abc import Iterator
from dataclasses import dataclass
from decimal import Decimal
from enum import Enum, auto

from .errors import FilterSyntaxError
from .types import (
    ComparisonOperator,
    FilterInstruction,
    MembershipComparison,
    ResultNegation,
    ScalarComparison,
    ScalarLiteral,
    ShortCircuitJump,
)


def parse_filter(filter_expression: str) -> tuple[FilterInstruction, ...]:
    """Translate a filter expression into a flat program, so nesting never uses the call stack."""
    return _FilterParser(filter_expression).parse_expression()


class _TokenKind(Enum):
    IDENTIFIER = auto()
    LITERAL = auto()
    COMPARISON_OPERATOR = auto()
    AND = auto()
    OR = auto()
    NOT = auto()
    LEFT_PARENTHESIS = auto()
    RIGHT_PARENTHESIS = auto()
    LEFT_BRACKET = auto()
    RIGHT_BRACKET = auto()
    COMMA = auto()
    DOT = auto()
    END = auto()


@dataclass(frozen=True, slots=True)
class _FilterToken:
    kind: _TokenKind
    offset: int
    text: str
    # Only meaningful for LITERAL tokens.
    literal: ScalarLiteral = None


@dataclass(frozen=True, slots=True)
class _PendingOperator:
    """An open parenthesis, or a logical operator whose right operand is still being parsed."""

    kind: _TokenKind
    # Only meaningful for AND and OR: the index reserved for their jump.
    jump_index: int = -1


_LOGICAL_PRECEDENCE_BY_KIND = {
    _TokenKind.OR: 1,
    _TokenKind.AND: 2,
    _TokenKind.NOT: 3,
}


class _FilterParser:
    """Operator-precedence parser that keeps pending operators on an explicit stack."""

    def __init__(self, filter_expression: str) -> None:
        self._tokens: Iterator[_FilterToken] = _tokenize_filter(filter_expression)
        self._current_token: _FilterToken = next(self._tokens)
        self._instructions: list[FilterInstruction] = []
        self._pending_operators: list[_PendingOperator] = []

    def parse_expression(self) -> tuple[FilterInstruction, ...]:
        while True:
            self._parse_operand_prefixes()
            self._parse_comparison()
            self._close_parentheses()

            if self._current_token.kind not in (_TokenKind.AND, _TokenKind.OR):
                break
            self._begin_binary_operator()

        self._emit_pending_operators(minimum_precedence=1)
        if self._current_token.kind is not _TokenKind.END or self._pending_operators:
            expected_syntax = "')'" if self._pending_operators else "end of input"
            raise self._build_unexpected_token_error(f"AND, OR, or {expected_syntax}")
        return tuple(self._instructions)

    # Logical operators and parentheses

    def _parse_operand_prefixes(self) -> None:
        while self._current_token.kind in (_TokenKind.NOT, _TokenKind.LEFT_PARENTHESIS):
            self._pending_operators.append(_PendingOperator(self._current_token.kind))
            self._advance_token()

    def _close_parentheses(self) -> None:
        while self._current_token.kind is _TokenKind.RIGHT_PARENTHESIS:
            self._emit_pending_operators(minimum_precedence=1)
            if not self._pending_operators:
                raise self._build_unexpected_token_error("AND, OR, or end of input")

            self._pending_operators.pop()
            self._advance_token()

    def _begin_binary_operator(self) -> None:
        operator_kind = self._current_token.kind
        self._emit_pending_operators(_LOGICAL_PRECEDENCE_BY_KIND[operator_kind])

        # The target is unknown until the right operand has been emitted.
        jump_index = len(self._instructions)
        self._instructions.append(
            ShortCircuitJump(deciding_result=operator_kind is _TokenKind.OR, target_index=-1)
        )
        self._pending_operators.append(_PendingOperator(operator_kind, jump_index))
        self._advance_token()

    def _emit_pending_operators(self, minimum_precedence: int) -> None:
        """Complete operators binding at least this tightly, up to the innermost parenthesis."""
        while self._pending_operators:
            pending_operator = self._pending_operators[-1]
            if pending_operator.kind is _TokenKind.LEFT_PARENTHESIS:
                return
            if _LOGICAL_PRECEDENCE_BY_KIND[pending_operator.kind] < minimum_precedence:
                return

            self._pending_operators.pop()
            if pending_operator.kind is _TokenKind.NOT:
                self._instructions.append(ResultNegation())
            else:
                self._instructions[pending_operator.jump_index] = ShortCircuitJump(
                    deciding_result=pending_operator.kind is _TokenKind.OR,
                    target_index=len(self._instructions),
                )

    # Comparisons

    def _parse_comparison(self) -> None:
        field_path = self._parse_field_path()
        operator_token = self._consume_token(
            _TokenKind.COMPARISON_OPERATOR, "a comparison operator"
        )
        operator = ComparisonOperator(operator_token.text.lower())

        if operator is ComparisonOperator.IN:
            self._instructions.append(MembershipComparison(field_path, self._parse_literal_list()))
        else:
            self._instructions.append(
                ScalarComparison(field_path, operator, self._parse_scalar_literal())
            )

    def _parse_field_path(self) -> tuple[str, ...]:
        field_names = [self._consume_token(_TokenKind.IDENTIFIER, "a field name").text]
        while self._current_token.kind is _TokenKind.DOT:
            self._advance_token()
            field_names.append(self._consume_token(_TokenKind.IDENTIFIER, "a field name").text)
        return tuple(field_names)

    def _parse_literal_list(self) -> tuple[ScalarLiteral, ...]:
        self._consume_token(_TokenKind.LEFT_BRACKET, "'['")
        literals: list[ScalarLiteral] = []

        if self._current_token.kind is not _TokenKind.RIGHT_BRACKET:
            literals.append(self._parse_scalar_literal())
            while self._current_token.kind is _TokenKind.COMMA:
                self._advance_token()
                literals.append(self._parse_scalar_literal())

        self._consume_token(_TokenKind.RIGHT_BRACKET, "']'")
        return tuple(literals)

    def _parse_scalar_literal(self) -> ScalarLiteral:
        return self._consume_token(_TokenKind.LITERAL, "a scalar literal").literal

    # Token access

    def _consume_token(self, expected_kind: _TokenKind, expected_syntax: str) -> _FilterToken:
        consumed_token = self._current_token
        if consumed_token.kind is not expected_kind:
            raise self._build_unexpected_token_error(expected_syntax)

        self._advance_token()
        return consumed_token

    def _advance_token(self) -> None:
        self._current_token = next(self._tokens)

    def _build_unexpected_token_error(self, expected_syntax: str) -> FilterSyntaxError:
        if self._current_token.kind is _TokenKind.END:
            found_syntax = "end of input"
        else:
            found_syntax = repr(self._current_token.text)
        return FilterSyntaxError(
            f"Expected {expected_syntax}, found {found_syntax}", self._current_token.offset
        )


_WHITESPACE_PATTERN = re.compile(r"[ \t\n\r]*")
_WORD_PATTERN = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_NUMBER_PATTERN = re.compile(r"-?[0-9]+(?P<fraction>\.[0-9]+)?")
_SYMBOL_PATTERN = re.compile(r"[=!<>]=|[<>()\[\],.]")
_UNESCAPED_TEXT_PATTERN_BY_QUOTE = {
    '"': re.compile(r'[^"\\]*'),
    "'": re.compile(r"[^'\\]*"),
}

_CHARACTER_BY_ESCAPE = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}

_LITERAL_BY_KEYWORD: dict[str, ScalarLiteral] = {"true": True, "false": False, "null": None}

_KIND_BY_KEYWORD = {
    "and": _TokenKind.AND,
    "or": _TokenKind.OR,
    "not": _TokenKind.NOT,
    "in": _TokenKind.COMPARISON_OPERATOR,
    "contains": _TokenKind.COMPARISON_OPERATOR,
    "true": _TokenKind.LITERAL,
    "false": _TokenKind.LITERAL,
    "null": _TokenKind.LITERAL,
}

_KIND_BY_PUNCTUATION = {
    "(": _TokenKind.LEFT_PARENTHESIS,
    ")": _TokenKind.RIGHT_PARENTHESIS,
    "[": _TokenKind.LEFT_BRACKET,
    "]": _TokenKind.RIGHT_BRACKET,
    ",": _TokenKind.COMMA,
    ".": _TokenKind.DOT,
}


def _tokenize_filter(filter_expression: str) -> Iterator[_FilterToken]:
    """Yield tokens lazily, so the leftmost error is reported whether lexical or grammatical."""
    offset = _skip_whitespace(filter_expression, 0)
    while offset < len(filter_expression):
        token = _read_token(filter_expression, offset)
        yield token
        offset = _skip_whitespace(filter_expression, offset + len(token.text))

    yield _FilterToken(_TokenKind.END, offset, "")


def _skip_whitespace(filter_expression: str, offset: int) -> int:
    whitespace_match = _WHITESPACE_PATTERN.match(filter_expression, offset)
    assert whitespace_match is not None
    return whitespace_match.end()


def _read_token(filter_expression: str, offset: int) -> _FilterToken:
    first_character = filter_expression[offset]
    if first_character in _UNESCAPED_TEXT_PATTERN_BY_QUOTE:
        return _read_string_token(filter_expression, offset)
    if first_character == "-" or first_character in "0123456789":
        return _read_number_token(filter_expression, offset)

    if word_match := _WORD_PATTERN.match(filter_expression, offset):
        word = word_match.group()
        keyword = word.lower()
        token_kind = _KIND_BY_KEYWORD.get(keyword, _TokenKind.IDENTIFIER)
        return _FilterToken(token_kind, offset, word, _LITERAL_BY_KEYWORD.get(keyword))

    if symbol_match := _SYMBOL_PATTERN.match(filter_expression, offset):
        symbol = symbol_match.group()
        token_kind = _KIND_BY_PUNCTUATION.get(symbol, _TokenKind.COMPARISON_OPERATOR)
        return _FilterToken(token_kind, offset, symbol)

    raise FilterSyntaxError(f"Unexpected character {first_character!r}", offset)


def _read_number_token(filter_expression: str, offset: int) -> _FilterToken:
    number_match = _NUMBER_PATTERN.match(filter_expression, offset)
    if number_match is None:
        raise FilterSyntaxError("Expected a digit after '-'", offset)

    number_text = number_match.group()
    if number_match["fraction"] is not None:
        return _FilterToken(_TokenKind.LITERAL, offset, number_text, float(number_text))

    if filter_expression.startswith(".", number_match.end()):
        raise FilterSyntaxError("Expected a digit after the decimal point", number_match.end())

    # int(str) rejects literals beyond the interpreter's digit limit; Decimal is exact and does not.
    return _FilterToken(_TokenKind.LITERAL, offset, number_text, int(Decimal(number_text)))


def _read_string_token(filter_expression: str, start_offset: int) -> _FilterToken:
    quote = filter_expression[start_offset]
    unescaped_text_pattern = _UNESCAPED_TEXT_PATTERN_BY_QUOTE[quote]
    text_segments: list[str] = []
    offset = start_offset + 1

    while True:
        text_match = unescaped_text_pattern.match(filter_expression, offset)
        assert text_match is not None
        text_segments.append(text_match.group())
        offset = text_match.end()

        if filter_expression.startswith(quote, offset):
            token_text = filter_expression[start_offset : offset + 1]
            return _FilterToken(
                _TokenKind.LITERAL, start_offset, token_text, "".join(text_segments)
            )

        # Otherwise the segment ended at a backslash or at the end of input.
        escape_character = filter_expression[offset + 1 : offset + 2]
        if not escape_character:
            raise FilterSyntaxError("Unterminated string", start_offset)
        if escape_character not in _CHARACTER_BY_ESCAPE:
            raise FilterSyntaxError(f"Invalid escape sequence '\\{escape_character}'", offset)

        text_segments.append(_CHARACTER_BY_ESCAPE[escape_character])
        offset += 2
