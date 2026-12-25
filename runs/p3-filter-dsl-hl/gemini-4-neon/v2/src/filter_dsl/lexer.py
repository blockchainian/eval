from __future__ import annotations

from dataclasses import dataclass
from enum import Enum

from .ast import ScalarValue
from .errors import FilterSyntaxError


class TokenKind(Enum):
    """Lexical token kinds for the query filter DSL."""

    IDENT = "IDENT"
    STRING = "STRING"
    INT = "INT"
    FLOAT = "FLOAT"
    BOOL = "BOOL"
    NULL = "NULL"
    AND = "AND"
    OR = "OR"
    NOT = "NOT"
    IN = "IN"
    CONTAINS = "CONTAINS"
    LPAREN = "("
    RPAREN = ")"
    LBRACKET = "["
    RBRACKET = "]"
    COMMA = ","
    DOT = "."
    EQ = "=="
    NE = "!="
    LT = "<"
    LE = "<="
    GT = ">"
    GE = ">="
    EOF = "EOF"


@dataclass(frozen=True, slots=True)
class Token:
    """Single lexical token with its parsed value, source lexeme, and 0-based offset."""

    kind: TokenKind
    value: ScalarValue
    lexeme: str
    offset: int


_ASCII_WHITESPACE = frozenset((" ", "\t", "\n", "\r"))

_SINGLE_CHAR_TOKENS: dict[str, TokenKind] = {
    "(": TokenKind.LPAREN,
    ")": TokenKind.RPAREN,
    "[": TokenKind.LBRACKET,
    "]": TokenKind.RBRACKET,
    ",": TokenKind.COMMA,
    ".": TokenKind.DOT,
}

_KEYWORDS: dict[str, tuple[TokenKind, ScalarValue]] = {
    "and": (TokenKind.AND, None),
    "or": (TokenKind.OR, None),
    "not": (TokenKind.NOT, None),
    "in": (TokenKind.IN, None),
    "contains": (TokenKind.CONTAINS, None),
    "true": (TokenKind.BOOL, True),
    "false": (TokenKind.BOOL, False),
    "null": (TokenKind.NULL, None),
}

_STRING_ESCAPES: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


def _is_ascii_digit(char: str) -> bool:
    return "0" <= char <= "9"


def _is_ascii_ident_start(char: str) -> bool:
    return ("A" <= char <= "Z") or ("a" <= char <= "z") or char == "_"


def _is_ascii_ident_part(char: str) -> bool:
    return _is_ascii_ident_start(char) or _is_ascii_digit(char)


def _scan_word(source: str, start: int) -> tuple[Token, int]:
    length = len(source)
    position = start + 1
    while position < length and _is_ascii_ident_part(source[position]):
        position += 1

    lexeme = source[start:position]
    keyword_entry = _KEYWORDS.get(lexeme.lower())
    if keyword_entry is not None:
        kind, keyword_value = keyword_entry
        return Token(kind, keyword_value, lexeme, start), position

    return Token(TokenKind.IDENT, lexeme, lexeme, start), position


def _scan_string_literal(source: str, start: int) -> tuple[Token, int]:
    quote_char = source[start]
    length = len(source)
    position = start + 1
    decoded_chars: list[str] = []

    while position < length:
        current_char = source[position]
        if current_char == quote_char:
            end_position = position + 1
            lexeme = source[start:end_position]
            return Token(TokenKind.STRING, "".join(decoded_chars), lexeme, start), end_position

        if current_char == "\\":
            escape_offset = position
            next_position = position + 1
            if next_position >= length:
                raise FilterSyntaxError("Unterminated string literal", start)

            escaped_char = source[next_position]
            replacement = _STRING_ESCAPES.get(escaped_char)
            if replacement is None:
                raise FilterSyntaxError(
                    f"Invalid escape sequence '\\{escaped_char}'",
                    escape_offset,
                )

            decoded_chars.append(replacement)
            position += 2
            continue

        decoded_chars.append(current_char)
        position += 1

    raise FilterSyntaxError("Unterminated string literal", start)


def _scan_number_literal(source: str, start: int) -> tuple[Token, int]:
    length = len(source)
    position = start

    if source[position] == "-":
        if position + 1 >= length or not _is_ascii_digit(source[position + 1]):
            raise FilterSyntaxError("Expected digit after '-'", start)
        position += 1

    while position < length and _is_ascii_digit(source[position]):
        position += 1

    if position < length and source[position] == ".":
        dot_offset = position
        if position + 1 >= length or not _is_ascii_digit(source[position + 1]):
            raise FilterSyntaxError("Expected digit after decimal point", dot_offset)

        position += 1
        while position < length and _is_ascii_digit(source[position]):
            position += 1

        lexeme = source[start:position]
        return Token(TokenKind.FLOAT, float(lexeme), lexeme, start), position

    lexeme = source[start:position]
    return Token(TokenKind.INT, int(lexeme), lexeme, start), position


def _scan_comparison_operator(source: str, start: int) -> tuple[Token, int]:
    current_char = source[start]
    has_equals_next = start + 1 < len(source) and source[start + 1] == "="

    if current_char == "=":
        if has_equals_next:
            return Token(TokenKind.EQ, None, "==", start), start + 2
        raise FilterSyntaxError("Unexpected '='; expected '=='", start)

    if current_char == "!":
        if has_equals_next:
            return Token(TokenKind.NE, None, "!=", start), start + 2
        raise FilterSyntaxError("Unexpected '!'; expected '!='", start)

    if current_char == "<":
        if has_equals_next:
            return Token(TokenKind.LE, None, "<=", start), start + 2
        return Token(TokenKind.LT, None, "<", start), start + 1

    if has_equals_next:
        return Token(TokenKind.GE, None, ">=", start), start + 2
    return Token(TokenKind.GT, None, ">", start), start + 1


def tokenize(source: str) -> list[Token]:
    """Tokenize a filter DSL expression into a list of tokens ending with EOF."""
    tokens: list[Token] = []
    length = len(source)
    position = 0

    while position < length:
        current_char = source[position]

        if current_char in _ASCII_WHITESPACE:
            position += 1
            continue

        single_kind = _SINGLE_CHAR_TOKENS.get(current_char)
        if single_kind is not None:
            tokens.append(Token(single_kind, None, current_char, position))
            position += 1
            continue

        if current_char in ("=", "!", "<", ">"):
            token, position = _scan_comparison_operator(source, position)
            tokens.append(token)
            continue

        if current_char in ('"', "'"):
            token, position = _scan_string_literal(source, position)
            tokens.append(token)
            continue

        if current_char == "-" or _is_ascii_digit(current_char):
            token, position = _scan_number_literal(source, position)
            tokens.append(token)
            continue

        if _is_ascii_ident_start(current_char):
            token, position = _scan_word(source, position)
            tokens.append(token)
            continue

        raise FilterSyntaxError(f"Unexpected character {current_char!r}", position)

    tokens.append(Token(TokenKind.EOF, None, "", length))
    return tokens
