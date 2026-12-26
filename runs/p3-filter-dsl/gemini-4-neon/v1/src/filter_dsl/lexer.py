from __future__ import annotations

from dataclasses import dataclass
from enum import Enum

from .errors import LexError


class TokenType(Enum):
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
    type: TokenType
    value: str
    position: int


_WHITESPACE: frozenset[str] = frozenset({" ", "\t", "\n", "\r"})

_SINGLE_CHAR_TOKENS: dict[str, TokenType] = {
    "(": TokenType.LPAREN,
    ")": TokenType.RPAREN,
    "[": TokenType.LBRACKET,
    "]": TokenType.RBRACKET,
    ",": TokenType.COMMA,
    ".": TokenType.DOT,
}

_KEYWORDS: dict[str, TokenType] = {
    "and": TokenType.AND,
    "or": TokenType.OR,
    "not": TokenType.NOT,
    "in": TokenType.IN,
    "contains": TokenType.CONTAINS,
}

_LITERAL_KEYWORDS: dict[str, tuple[TokenType, str]] = {
    "true": (TokenType.BOOL, "true"),
    "false": (TokenType.BOOL, "false"),
    "null": (TokenType.NULL, "null"),
}

_ESCAPE_SEQUENCES: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


def _is_ascii_ident_start(char: str) -> bool:
    return ("a" <= char <= "z") or ("A" <= char <= "Z") or char == "_"


def _is_ascii_ident_continue(char: str) -> bool:
    return _is_ascii_ident_start(char) or _is_ascii_digit(char)


def _is_ascii_digit(char: str) -> bool:
    return "0" <= char <= "9"


def _scan_string(source: str, start_pos: int) -> tuple[Token, int]:
    quote_char = source[start_pos]
    source_length = len(source)
    cursor = start_pos + 1
    decoded_chars: list[str] = []

    while cursor < source_length:
        current_char = source[cursor]

        if current_char == quote_char:
            token = Token(TokenType.STRING, "".join(decoded_chars), start_pos)
            return token, cursor + 1

        if current_char == "\\":
            escape_pos = cursor
            cursor += 1
            if cursor >= source_length:
                raise LexError("Unterminated string literal", start_pos)

            escaped_char = source[cursor]
            if escaped_char not in _ESCAPE_SEQUENCES:
                raise LexError(f"Invalid escape sequence '\\{escaped_char}'", escape_pos)

            decoded_chars.append(_ESCAPE_SEQUENCES[escaped_char])
            cursor += 1
            continue

        decoded_chars.append(current_char)
        cursor += 1

    raise LexError("Unterminated string literal", start_pos)


def _scan_number(source: str, start_pos: int) -> tuple[Token, int]:
    source_length = len(source)
    cursor = start_pos

    if source[cursor] == "-":
        cursor += 1
        if cursor >= source_length or not _is_ascii_digit(source[cursor]):
            raise LexError("Unexpected '-'; expected digit", start_pos)

    while cursor < source_length and _is_ascii_digit(source[cursor]):
        cursor += 1

    if cursor < source_length and source[cursor] == ".":
        dot_pos = cursor
        cursor += 1
        if cursor >= source_length or not _is_ascii_digit(source[cursor]):
            raise LexError("Expected digit after decimal point", dot_pos)

        while cursor < source_length and _is_ascii_digit(source[cursor]):
            cursor += 1

    token = Token(TokenType.NUMBER, source[start_pos:cursor], start_pos)
    return token, cursor


def _scan_identifier_or_keyword(source: str, start_pos: int) -> tuple[Token, int]:
    source_length = len(source)
    cursor = start_pos + 1

    while cursor < source_length and _is_ascii_ident_continue(source[cursor]):
        cursor += 1

    lexeme = source[start_pos:cursor]
    lowered = lexeme.lower()

    if lowered in _LITERAL_KEYWORDS:
        token_type, normalized_value = _LITERAL_KEYWORDS[lowered]
        return Token(token_type, normalized_value, start_pos), cursor

    if lowered in _KEYWORDS:
        return Token(_KEYWORDS[lowered], lexeme, start_pos), cursor

    return Token(TokenType.IDENT, lexeme, start_pos), cursor


def _scan_operator(source: str, start_pos: int) -> tuple[Token, int]:
    current_char = source[start_pos]
    next_char = source[start_pos + 1] if start_pos + 1 < len(source) else ""

    if current_char == "=":
        if next_char == "=":
            return Token(TokenType.EQ, "==", start_pos), start_pos + 2
        raise LexError("Unexpected '='; expected '=='", start_pos)

    if current_char == "!":
        if next_char == "=":
            return Token(TokenType.NEQ, "!=", start_pos), start_pos + 2
        raise LexError("Unexpected '!'; expected '!='", start_pos)

    if current_char == "<":
        if next_char == "=":
            return Token(TokenType.LTE, "<=", start_pos), start_pos + 2
        return Token(TokenType.LT, "<", start_pos), start_pos + 1

    if current_char == ">":
        if next_char == "=":
            return Token(TokenType.GTE, ">=", start_pos), start_pos + 2
        return Token(TokenType.GT, ">", start_pos), start_pos + 1

    raise LexError(f"Unexpected character {current_char!r}", start_pos)


def tokenize(source: str) -> list[Token]:
    """Convert filter DSL source text into a list of tokens ending with EOF."""
    tokens: list[Token] = []
    source_length = len(source)
    cursor = 0

    while cursor < source_length:
        current_char = source[cursor]

        if current_char in _WHITESPACE:
            cursor += 1
            continue

        if current_char in _SINGLE_CHAR_TOKENS:
            tokens.append(Token(_SINGLE_CHAR_TOKENS[current_char], current_char, cursor))
            cursor += 1
            continue

        if current_char in ("=", "!", "<", ">"):
            token, cursor = _scan_operator(source, cursor)
            tokens.append(token)
            continue

        if current_char in ('"', "'"):
            token, cursor = _scan_string(source, cursor)
            tokens.append(token)
            continue

        if current_char == "-" or _is_ascii_digit(current_char):
            token, cursor = _scan_number(source, cursor)
            tokens.append(token)
            continue

        if _is_ascii_ident_start(current_char):
            token, cursor = _scan_identifier_or_keyword(source, cursor)
            tokens.append(token)
            continue

        raise LexError(f"Unexpected character {current_char!r}", cursor)

    tokens.append(Token(TokenType.EOF, "", source_length))
    return tokens
