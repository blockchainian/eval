"""Hand-written lexer for the query filter DSL."""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum

from filter_dsl.errors import LexError


class TokenType(Enum):
    """Token categories produced by the filter DSL lexer."""

    IDENT = "IDENT"
    STRING = "STRING"
    NUMBER = "NUMBER"
    BOOL = "BOOL"
    NULL = "NULL"
    LPAREN = "LPAREN"
    RPAREN = "RPAREN"
    LBRACKET = "LBRACKET"
    RBRACKET = "RBRACKET"
    COMMA = "COMMA"
    DOT = "DOT"
    EQ = "EQ"
    NEQ = "NEQ"
    LT = "LT"
    LTE = "LTE"
    GT = "GT"
    GTE = "GTE"
    AND = "AND"
    OR = "OR"
    NOT = "NOT"
    IN = "IN"
    CONTAINS = "CONTAINS"
    EOF = "EOF"


@dataclass(frozen=True)
class Token:
    """Single lexical token with its source offset."""

    type: TokenType
    value: str
    position: int


_WHITESPACE_CHARS = frozenset((" ", "\t", "\n", "\r"))

_SINGLE_CHAR_TOKENS: dict[str, TokenType] = {
    "(": TokenType.LPAREN,
    ")": TokenType.RPAREN,
    "[": TokenType.LBRACKET,
    "]": TokenType.RBRACKET,
    ",": TokenType.COMMA,
    ".": TokenType.DOT,
}

_KEYWORDS: dict[str, tuple[TokenType, str | None]] = {
    "and": (TokenType.AND, None),
    "or": (TokenType.OR, None),
    "not": (TokenType.NOT, None),
    "in": (TokenType.IN, None),
    "contains": (TokenType.CONTAINS, None),
    "true": (TokenType.BOOL, "true"),
    "false": (TokenType.BOOL, "false"),
    "null": (TokenType.NULL, "null"),
}

_ESCAPE_MAP: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


def _is_ascii_ident_start(char: str) -> bool:
    return ("a" <= char <= "z") or ("A" <= char <= "Z") or char == "_"


def _is_ascii_digit(char: str) -> bool:
    return "0" <= char <= "9"


def _is_ascii_ident_part(char: str) -> bool:
    return _is_ascii_ident_start(char) or _is_ascii_digit(char)


def _scan_string(source: str, start_pos: int) -> tuple[Token, int]:
    quote_char = source[start_pos]
    cursor = start_pos + 1
    source_length = len(source)
    chars: list[str] = []

    while cursor < source_length:
        current_char = source[cursor]

        if current_char == quote_char:
            return Token(TokenType.STRING, "".join(chars), start_pos), cursor + 1

        if current_char == "\\":
            if cursor + 1 >= source_length:
                raise LexError("Unterminated string literal", start_pos)

            escaped_char = source[cursor + 1]
            replacement = _ESCAPE_MAP.get(escaped_char)
            if replacement is None:
                raise LexError(f"Invalid escape sequence '\\{escaped_char}'", cursor)

            chars.append(replacement)
            cursor += 2
            continue

        chars.append(current_char)
        cursor += 1

    raise LexError("Unterminated string literal", start_pos)


def _scan_number(source: str, start_pos: int) -> tuple[Token, int]:
    cursor = start_pos
    source_length = len(source)

    if source[cursor] == "-":
        cursor += 1
        if cursor >= source_length or not _is_ascii_digit(source[cursor]):
            raise LexError("Expected digit after '-'", start_pos)

    while cursor < source_length and _is_ascii_digit(source[cursor]):
        cursor += 1

    if cursor < source_length and source[cursor] == ".":
        dot_pos = cursor
        cursor += 1
        if cursor >= source_length or not _is_ascii_digit(source[cursor]):
            raise LexError("Expected digit after decimal point", dot_pos)

        while cursor < source_length and _is_ascii_digit(source[cursor]):
            cursor += 1

    return Token(TokenType.NUMBER, source[start_pos:cursor], start_pos), cursor


def _scan_identifier_or_keyword(source: str, start_pos: int) -> tuple[Token, int]:
    cursor = start_pos + 1
    source_length = len(source)

    while cursor < source_length and _is_ascii_ident_part(source[cursor]):
        cursor += 1

    lexeme = source[start_pos:cursor]
    keyword_entry = _KEYWORDS.get(lexeme.lower())
    if keyword_entry is not None:
        token_type, normalized_value = keyword_entry
        token_value = normalized_value if normalized_value is not None else lexeme
        return Token(token_type, token_value, start_pos), cursor

    return Token(TokenType.IDENT, lexeme, start_pos), cursor


def tokenize(source: str) -> list[Token]:
    """Convert filter DSL source text into a list of tokens ending with EOF."""
    tokens: list[Token] = []
    cursor = 0
    source_length = len(source)

    while cursor < source_length:
        current_char = source[cursor]

        if current_char in _WHITESPACE_CHARS:
            cursor += 1
            continue

        # Single-character punctuation
        single_token_type = _SINGLE_CHAR_TOKENS.get(current_char)
        if single_token_type is not None:
            tokens.append(Token(single_token_type, current_char, cursor))
            cursor += 1
            continue

        # Two-character and comparison operators
        if current_char == "=":
            if cursor + 1 < source_length and source[cursor + 1] == "=":
                tokens.append(Token(TokenType.EQ, "==", cursor))
                cursor += 2
                continue
            raise LexError("Unexpected character '='; expected '=='", cursor)

        if current_char == "!":
            if cursor + 1 < source_length and source[cursor + 1] == "=":
                tokens.append(Token(TokenType.NEQ, "!=", cursor))
                cursor += 2
                continue
            raise LexError("Unexpected character '!'; expected '!='", cursor)

        if current_char == "<":
            if cursor + 1 < source_length and source[cursor + 1] == "=":
                tokens.append(Token(TokenType.LTE, "<=", cursor))
                cursor += 2
                continue
            tokens.append(Token(TokenType.LT, "<", cursor))
            cursor += 1
            continue

        if current_char == ">":
            if cursor + 1 < source_length and source[cursor + 1] == "=":
                tokens.append(Token(TokenType.GTE, ">=", cursor))
                cursor += 2
                continue
            tokens.append(Token(TokenType.GT, ">", cursor))
            cursor += 1
            continue

        # String literals
        if current_char in ('"', "'"):
            token, cursor = _scan_string(source, cursor)
            tokens.append(token)
            continue

        # Numeric literals
        if current_char == "-" or _is_ascii_digit(current_char):
            token, cursor = _scan_number(source, cursor)
            tokens.append(token)
            continue

        # Identifiers and keywords
        if _is_ascii_ident_start(current_char):
            token, cursor = _scan_identifier_or_keyword(source, cursor)
            tokens.append(token)
            continue

        raise LexError(f"Unexpected character {current_char!r}", cursor)

    tokens.append(Token(TokenType.EOF, "", source_length))
    return tokens
