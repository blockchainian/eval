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


_WHITESPACE = frozenset(" \t\n\r")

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

_ESCAPES: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


def _is_ascii_ident_start(ch: str) -> bool:
    return ("a" <= ch <= "z") or ("A" <= ch <= "Z") or ch == "_"


def _is_ascii_digit(ch: str) -> bool:
    return "0" <= ch <= "9"


def _is_ascii_ident_part(ch: str) -> bool:
    return _is_ascii_ident_start(ch) or _is_ascii_digit(ch)


def _scan_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    pos = start + 1
    length = len(source)
    chars: list[str] = []

    while pos < length:
        ch = source[pos]
        if ch == quote:
            return Token(TokenType.STRING, "".join(chars), start), pos + 1

        if ch == "\\":
            if pos + 1 >= length:
                raise LexError("Unterminated string literal", start)

            escaped = source[pos + 1]
            if escaped not in _ESCAPES:
                raise LexError(f"Invalid escape sequence '\\{escaped}'", pos)

            chars.append(_ESCAPES[escaped])
            pos += 2
            continue

        chars.append(ch)
        pos += 1

    raise LexError("Unterminated string literal", start)


def _scan_number(source: str, start: int) -> tuple[Token, int]:
    pos = start
    length = len(source)

    if source[pos] == "-":
        pos += 1
        if pos >= length or not _is_ascii_digit(source[pos]):
            raise LexError("Expected digit after '-'", start)

    while pos < length and _is_ascii_digit(source[pos]):
        pos += 1

    if pos < length and source[pos] == ".":
        dot_pos = pos
        pos += 1
        if pos >= length or not _is_ascii_digit(source[pos]):
            raise LexError("Expected digit after decimal point", dot_pos)

        while pos < length and _is_ascii_digit(source[pos]):
            pos += 1

    return Token(TokenType.NUMBER, source[start:pos], start), pos


def _scan_identifier(source: str, start: int) -> tuple[Token, int]:
    pos = start + 1
    length = len(source)

    while pos < length and _is_ascii_ident_part(source[pos]):
        pos += 1

    lexeme = source[start:pos]
    lowered = lexeme.lower()

    if lowered in ("true", "false"):
        return Token(TokenType.BOOL, lowered, start), pos

    if lowered == "null":
        return Token(TokenType.NULL, "null", start), pos

    keyword_type = _KEYWORDS.get(lowered)
    if keyword_type is not None:
        return Token(keyword_type, lexeme, start), pos

    return Token(TokenType.IDENT, lexeme, start), pos


def tokenize(source: str) -> list[Token]:
    tokens: list[Token] = []
    pos = 0
    length = len(source)

    while pos < length:
        ch = source[pos]

        if ch in _WHITESPACE:
            pos += 1
            continue

        single_type = _SINGLE_CHAR_TOKENS.get(ch)
        if single_type is not None:
            tokens.append(Token(single_type, ch, pos))
            pos += 1
            continue

        if ch in ('"', "'"):
            token, pos = _scan_string(source, pos)
            tokens.append(token)
            continue

        if _is_ascii_digit(ch) or ch == "-":
            token, pos = _scan_number(source, pos)
            tokens.append(token)
            continue

        if _is_ascii_ident_start(ch):
            token, pos = _scan_identifier(source, pos)
            tokens.append(token)
            continue

        if ch == "=":
            if pos + 1 < length and source[pos + 1] == "=":
                tokens.append(Token(TokenType.EQ, "==", pos))
                pos += 2
                continue
            raise LexError("Unexpected character '='", pos)

        if ch == "!":
            if pos + 1 < length and source[pos + 1] == "=":
                tokens.append(Token(TokenType.NEQ, "!=", pos))
                pos += 2
                continue
            raise LexError("Unexpected character '!'", pos)

        if ch == "<":
            if pos + 1 < length and source[pos + 1] == "=":
                tokens.append(Token(TokenType.LTE, "<=", pos))
                pos += 2
                continue
            tokens.append(Token(TokenType.LT, "<", pos))
            pos += 1
            continue

        if ch == ">":
            if pos + 1 < length and source[pos + 1] == "=":
                tokens.append(Token(TokenType.GTE, ">=", pos))
                pos += 2
                continue
            tokens.append(Token(TokenType.GT, ">", pos))
            pos += 1
            continue

        raise LexError(f"Unexpected character {ch!r}", pos)

    tokens.append(Token(TokenType.EOF, "", length))
    return tokens
