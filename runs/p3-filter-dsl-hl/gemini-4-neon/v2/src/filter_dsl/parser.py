from __future__ import annotations

from dataclasses import dataclass
from enum import Enum, auto

from .errors import FilterSyntaxError
from .types import (
    ComparisonNode,
    ComparisonOperator,
    FilterExpressionNode,
    LogicalNode,
    LogicalOperator,
    NotNode,
    ScalarLiteral,
)


def parse_filter_expression(expression: str) -> FilterExpressionNode:
    """Parse a filter DSL expression string into an immutable AST."""
    tokens = _tokenize_filter_expression(expression)
    parser = _FilterExpressionParser(tokens)
    return parser.parse()


class _FilterTokenKind(Enum):
    IDENTIFIER = auto()
    STRING = auto()
    NUMBER = auto()
    BOOLEAN = auto()
    NULL = auto()
    AND = auto()
    OR = auto()
    NOT = auto()
    IN = auto()
    CONTAINS = auto()
    LPAREN = auto()
    RPAREN = auto()
    LBRACKET = auto()
    RBRACKET = auto()
    COMMA = auto()
    DOT = auto()
    EQUAL = auto()
    NOT_EQUAL = auto()
    LESS_THAN = auto()
    LESS_EQUAL = auto()
    GREATER_THAN = auto()
    GREATER_EQUAL = auto()
    EOF = auto()


class _FilterOperator(Enum):
    LPAREN = auto()
    OR = auto()
    AND = auto()
    NOT = auto()


@dataclass(frozen=True, slots=True)
class _FilterToken:
    kind: _FilterTokenKind
    lexeme: str
    offset: int
    literal_value: ScalarLiteral = None


_ASCII_WHITESPACE: frozenset[str] = frozenset((" ", "\t", "\n", "\r"))

_SINGLE_CHAR_TOKENS: dict[str, _FilterTokenKind] = {
    "(": _FilterTokenKind.LPAREN,
    ")": _FilterTokenKind.RPAREN,
    "[": _FilterTokenKind.LBRACKET,
    "]": _FilterTokenKind.RBRACKET,
    ",": _FilterTokenKind.COMMA,
    ".": _FilterTokenKind.DOT,
}

_STRING_ESCAPES: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}

_KEYWORD_TOKENS: dict[str, tuple[_FilterTokenKind, ScalarLiteral]] = {
    "and": (_FilterTokenKind.AND, None),
    "or": (_FilterTokenKind.OR, None),
    "not": (_FilterTokenKind.NOT, None),
    "in": (_FilterTokenKind.IN, None),
    "contains": (_FilterTokenKind.CONTAINS, None),
    "true": (_FilterTokenKind.BOOLEAN, True),
    "false": (_FilterTokenKind.BOOLEAN, False),
    "null": (_FilterTokenKind.NULL, None),
}

_COMPARISON_OPERATORS: dict[_FilterTokenKind, ComparisonOperator] = {
    _FilterTokenKind.EQUAL: ComparisonOperator.EQUAL,
    _FilterTokenKind.NOT_EQUAL: ComparisonOperator.NOT_EQUAL,
    _FilterTokenKind.LESS_THAN: ComparisonOperator.LESS_THAN,
    _FilterTokenKind.LESS_EQUAL: ComparisonOperator.LESS_EQUAL,
    _FilterTokenKind.GREATER_THAN: ComparisonOperator.GREATER_THAN,
    _FilterTokenKind.GREATER_EQUAL: ComparisonOperator.GREATER_EQUAL,
    _FilterTokenKind.IN: ComparisonOperator.IN,
    _FilterTokenKind.CONTAINS: ComparisonOperator.CONTAINS,
}

_SCALAR_LITERAL_KINDS: frozenset[_FilterTokenKind] = frozenset(
    (
        _FilterTokenKind.STRING,
        _FilterTokenKind.NUMBER,
        _FilterTokenKind.BOOLEAN,
        _FilterTokenKind.NULL,
    )
)

_OPERATOR_PRECEDENCE: dict[_FilterOperator, int] = {
    _FilterOperator.LPAREN: 0,
    _FilterOperator.OR: 1,
    _FilterOperator.AND: 2,
    _FilterOperator.NOT: 3,
}


class _FilterExpressionParser:
    """Iterative precedence-climbing parser for filter DSL token streams."""

    def __init__(self, tokens: list[_FilterToken]) -> None:
        self._tokens = tokens
        self._position = 0

    def parse(self) -> FilterExpressionNode:
        operator_stack: list[_FilterOperator] = []
        operand_stack: list[FilterExpressionNode] = []
        expecting_operand = True

        while True:
            token = self._current_token()

            if expecting_operand:
                if token.kind is _FilterTokenKind.LPAREN:
                    self._advance_token()
                    operator_stack.append(_FilterOperator.LPAREN)
                    continue

                if token.kind is _FilterTokenKind.NOT:
                    self._advance_token()
                    operator_stack.append(_FilterOperator.NOT)
                    continue

                if token.kind is _FilterTokenKind.IDENTIFIER:
                    operand_stack.append(self._parse_comparison())
                    expecting_operand = False
                    continue

                if token.kind is _FilterTokenKind.EOF:
                    if self._position == 0:
                        raise FilterSyntaxError("Empty filter expression", token.offset)
                    raise FilterSyntaxError(
                        "Expected expression before end of input",
                        token.offset,
                    )

                raise FilterSyntaxError(
                    f"Unexpected token {token.lexeme!r}",
                    token.offset,
                )

            if token.kind is _FilterTokenKind.AND:
                self._advance_token()
                self._reduce_operators_for(
                    _FilterOperator.AND,
                    operator_stack,
                    operand_stack,
                )
                operator_stack.append(_FilterOperator.AND)
                expecting_operand = True
                continue

            if token.kind is _FilterTokenKind.OR:
                self._advance_token()
                self._reduce_operators_for(
                    _FilterOperator.OR,
                    operator_stack,
                    operand_stack,
                )
                operator_stack.append(_FilterOperator.OR)
                expecting_operand = True
                continue

            if token.kind is _FilterTokenKind.RPAREN:
                self._advance_token()
                while (
                    operator_stack
                    and operator_stack[-1] is not _FilterOperator.LPAREN
                ):
                    self._reduce_top_operator(operator_stack, operand_stack)

                if not operator_stack:
                    raise FilterSyntaxError("Unexpected ')'", token.offset)

                operator_stack.pop()
                continue

            if token.kind is _FilterTokenKind.EOF:
                while operator_stack:
                    if operator_stack[-1] is _FilterOperator.LPAREN:
                        raise FilterSyntaxError("Unclosed '('", token.offset)
                    self._reduce_top_operator(operator_stack, operand_stack)
                return operand_stack[0]

            raise FilterSyntaxError(
                f"Unexpected token {token.lexeme!r}",
                token.offset,
            )

    def _current_token(self) -> _FilterToken:
        return self._tokens[self._position]

    def _advance_token(self) -> _FilterToken:
        token = self._tokens[self._position]
        self._position += 1
        return token

    def _reduce_operators_for(
        self,
        incoming_operator: _FilterOperator,
        operator_stack: list[_FilterOperator],
        operand_stack: list[FilterExpressionNode],
    ) -> None:
        incoming_precedence = _OPERATOR_PRECEDENCE[incoming_operator]
        while (
            operator_stack
            and _OPERATOR_PRECEDENCE[operator_stack[-1]] >= incoming_precedence
        ):
            self._reduce_top_operator(operator_stack, operand_stack)

    def _reduce_top_operator(
        self,
        operator_stack: list[_FilterOperator],
        operand_stack: list[FilterExpressionNode],
    ) -> None:
        operator = operator_stack.pop()

        if operator is _FilterOperator.NOT:
            operand = operand_stack.pop()
            operand_stack.append(NotNode(operand=operand))
            return

        right_operand = operand_stack.pop()
        left_operand = operand_stack.pop()
        logical_operator = (
            LogicalOperator.AND
            if operator is _FilterOperator.AND
            else LogicalOperator.OR
        )
        operand_stack.append(
            LogicalNode(
                operator=logical_operator,
                left=left_operand,
                right=right_operand,
            )
        )

    def _parse_comparison(self) -> ComparisonNode:
        field_path = self._parse_field_path()
        comparison_operator = self._parse_comparison_operator()

        if comparison_operator is ComparisonOperator.IN:
            literal: ScalarLiteral | tuple[ScalarLiteral, ...] = (
                self._parse_literal_list()
            )
        else:
            literal = self._parse_scalar_literal()

        return ComparisonNode(
            field_path=field_path,
            operator=comparison_operator,
            literal=literal,
        )

    def _parse_field_path(self) -> tuple[str, ...]:
        first_segment = self._advance_token()
        field_segments = [first_segment.lexeme]

        while self._current_token().kind is _FilterTokenKind.DOT:
            self._advance_token()
            segment_token = self._current_token()
            if segment_token.kind is not _FilterTokenKind.IDENTIFIER:
                raise FilterSyntaxError(
                    "Expected field identifier after '.'",
                    segment_token.offset,
                )
            field_segments.append(self._advance_token().lexeme)

        return tuple(field_segments)

    def _parse_comparison_operator(self) -> ComparisonOperator:
        operator_token = self._current_token()
        comparison_operator = _COMPARISON_OPERATORS.get(operator_token.kind)
        if comparison_operator is None:
            raise FilterSyntaxError(
                "Expected comparison operator",
                operator_token.offset,
            )
        self._advance_token()
        return comparison_operator

    def _parse_scalar_literal(self) -> ScalarLiteral:
        literal_token = self._current_token()
        if literal_token.kind not in _SCALAR_LITERAL_KINDS:
            raise FilterSyntaxError(
                "Expected scalar literal",
                literal_token.offset,
            )
        self._advance_token()
        return literal_token.literal_value

    def _parse_literal_list(self) -> tuple[ScalarLiteral, ...]:
        open_bracket = self._current_token()
        if open_bracket.kind is not _FilterTokenKind.LBRACKET:
            raise FilterSyntaxError(
                "Expected '[' for 'in' list",
                open_bracket.offset,
            )
        self._advance_token()

        if self._current_token().kind is _FilterTokenKind.RBRACKET:
            self._advance_token()
            return ()

        list_items: list[ScalarLiteral] = [self._parse_scalar_literal()]
        while self._current_token().kind is _FilterTokenKind.COMMA:
            self._advance_token()
            list_items.append(self._parse_scalar_literal())

        close_bracket = self._current_token()
        if close_bracket.kind is not _FilterTokenKind.RBRACKET:
            raise FilterSyntaxError(
                "Expected ',' or ']' in list literal",
                close_bracket.offset,
            )
        self._advance_token()
        return tuple(list_items)


def _tokenize_filter_expression(expression: str) -> list[_FilterToken]:
    tokens: list[_FilterToken] = []
    length = len(expression)
    idx = 0

    while idx < length:
        ch = expression[idx]

        if ch in _ASCII_WHITESPACE:
            idx += 1
            continue

        single_char_kind = _SINGLE_CHAR_TOKENS.get(ch)
        if single_char_kind is not None:
            tokens.append(_FilterToken(single_char_kind, ch, idx))
            idx += 1
            continue

        if ch == "=":
            if idx + 1 < length and expression[idx + 1] == "=":
                tokens.append(_FilterToken(_FilterTokenKind.EQUAL, "==", idx))
                idx += 2
                continue
            raise FilterSyntaxError("Expected '=='", idx)

        if ch == "!":
            if idx + 1 < length and expression[idx + 1] == "=":
                tokens.append(_FilterToken(_FilterTokenKind.NOT_EQUAL, "!=", idx))
                idx += 2
                continue
            raise FilterSyntaxError("Expected '!='", idx)

        if ch == "<":
            if idx + 1 < length and expression[idx + 1] == "=":
                tokens.append(_FilterToken(_FilterTokenKind.LESS_EQUAL, "<=", idx))
                idx += 2
                continue
            tokens.append(_FilterToken(_FilterTokenKind.LESS_THAN, "<", idx))
            idx += 1
            continue

        if ch == ">":
            if idx + 1 < length and expression[idx + 1] == "=":
                tokens.append(_FilterToken(_FilterTokenKind.GREATER_EQUAL, ">=", idx))
                idx += 2
                continue
            tokens.append(_FilterToken(_FilterTokenKind.GREATER_THAN, ">", idx))
            idx += 1
            continue

        if ch == '"' or ch == "'":
            token, idx = _scan_string_literal(expression, idx)
            tokens.append(token)
            continue

        if ch == "-" or _is_ascii_digit(ch):
            token, idx = _scan_numeric_literal(expression, idx)
            tokens.append(token)
            continue

        if _is_ascii_identifier_start(ch):
            token, idx = _scan_identifier_or_keyword(expression, idx)
            tokens.append(token)
            continue

        raise FilterSyntaxError(f"Unexpected character {ch!r}", idx)

    tokens.append(_FilterToken(_FilterTokenKind.EOF, "", length))
    return tokens


def _scan_string_literal(expression: str, start_offset: int) -> tuple[_FilterToken, int]:
    quote_char = expression[start_offset]
    length = len(expression)
    idx = start_offset + 1
    decoded_chars: list[str] = []

    while idx < length:
        ch = expression[idx]

        if ch == quote_char:
            end_offset = idx + 1
            return (
                _FilterToken(
                    kind=_FilterTokenKind.STRING,
                    lexeme=expression[start_offset:end_offset],
                    offset=start_offset,
                    literal_value="".join(decoded_chars),
                ),
                end_offset,
            )

        if ch == "\\":
            if idx + 1 >= length:
                break
            escaped_char = _STRING_ESCAPES.get(expression[idx + 1])
            if escaped_char is None:
                raise FilterSyntaxError(
                    f"Invalid escape sequence '\\{expression[idx + 1]}'",
                    idx,
                )
            decoded_chars.append(escaped_char)
            idx += 2
            continue

        decoded_chars.append(ch)
        idx += 1

    raise FilterSyntaxError("Unterminated string literal", start_offset)


def _scan_numeric_literal(expression: str, start_offset: int) -> tuple[_FilterToken, int]:
    length = len(expression)
    idx = start_offset

    if expression[idx] == "-":
        if idx + 1 >= length or not _is_ascii_digit(expression[idx + 1]):
            raise FilterSyntaxError("Expected digit after '-'", start_offset)
        idx += 1

    while idx < length and _is_ascii_digit(expression[idx]):
        idx += 1

    is_float = False
    if idx < length and expression[idx] == ".":
        dot_offset = idx
        if idx + 1 >= length or not _is_ascii_digit(expression[idx + 1]):
            raise FilterSyntaxError(
                "Expected digit after '.' in numeric literal",
                dot_offset,
            )
        is_float = True
        idx += 1
        while idx < length and _is_ascii_digit(expression[idx]):
            idx += 1

    lexeme = expression[start_offset:idx]
    numeric_value: int | float = float(lexeme) if is_float else int(lexeme)
    return (
        _FilterToken(
            kind=_FilterTokenKind.NUMBER,
            lexeme=lexeme,
            offset=start_offset,
            literal_value=numeric_value,
        ),
        idx,
    )


def _scan_identifier_or_keyword(
    expression: str,
    start_offset: int,
) -> tuple[_FilterToken, int]:
    length = len(expression)
    idx = start_offset + 1
    while idx < length and _is_ascii_identifier_part(expression[idx]):
        idx += 1

    lexeme = expression[start_offset:idx]
    keyword_entry = _KEYWORD_TOKENS.get(lexeme.lower())
    if keyword_entry is not None:
        token_kind, literal_value = keyword_entry
        return (
            _FilterToken(
                kind=token_kind,
                lexeme=lexeme,
                offset=start_offset,
                literal_value=literal_value,
            ),
            idx,
        )

    return (
        _FilterToken(
            kind=_FilterTokenKind.IDENTIFIER,
            lexeme=lexeme,
            offset=start_offset,
        ),
        idx,
    )


def _is_ascii_digit(ch: str) -> bool:
    return "0" <= ch <= "9"


def _is_ascii_identifier_start(ch: str) -> bool:
    return ("a" <= ch <= "z") or ("A" <= ch <= "Z") or ch == "_"


def _is_ascii_identifier_part(ch: str) -> bool:
    return _is_ascii_identifier_start(ch) or _is_ascii_digit(ch)
