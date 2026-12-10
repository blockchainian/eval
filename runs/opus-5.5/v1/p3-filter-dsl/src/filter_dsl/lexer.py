"""Hand-written lexer for the filter DSL."""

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
_DIGITS = frozenset("0123456789")
_IDENT_START = frozenset("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_")
_IDENT_PART = _IDENT_START | _DIGITS

_SINGLE_CHAR = {
    "(": TokenType.LPAREN,
    ")": TokenType.RPAREN,
    "[": TokenType.LBRACKET,
    "]": TokenType.RBRACKET,
    ",": TokenType.COMMA,
    ".": TokenType.DOT,
}

# Operators that may be followed by "=": (type alone or None if invalid, type with "=").
_COMPARISON = {
    "=": (None, TokenType.EQ),
    "!": (None, TokenType.NEQ),
    "<": (TokenType.LT, TokenType.LTE),
    ">": (TokenType.GT, TokenType.GTE),
}

_KEYWORDS = {
    "and": TokenType.AND,
    "or": TokenType.OR,
    "not": TokenType.NOT,
    "in": TokenType.IN,
    "contains": TokenType.CONTAINS,
}

_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}


def tokenize(source: str) -> list[Token]:
    """Split ``source`` into tokens, ending with an EOF token.

    Raises ``LexError`` with the 0-based offset of the offending character.
    """
    tokens: list[Token] = []
    length = len(source)
    pos = 0

    while pos < length:
        char = source[pos]

        if char in _WHITESPACE:
            pos += 1
        elif char in _SINGLE_CHAR:
            tokens.append(Token(_SINGLE_CHAR[char], char, pos))
            pos += 1
        elif char in _COMPARISON:
            alone, with_eq = _COMPARISON[char]
            if pos + 1 < length and source[pos + 1] == "=":
                tokens.append(Token(with_eq, char + "=", pos))
                pos += 2
            elif alone is None:
                raise LexError(f"Unexpected character {char!r}", pos)
            else:
                tokens.append(Token(alone, char, pos))
                pos += 1
        elif char == '"' or char == "'":
            token, pos = _scan_string(source, pos)
            tokens.append(token)
        elif char in _DIGITS or char == "-":
            token, pos = _scan_number(source, pos)
            tokens.append(token)
        elif char in _IDENT_START:
            token, pos = _scan_word(source, pos)
            tokens.append(token)
        else:
            raise LexError(f"Unexpected character {char!r}", pos)

    tokens.append(Token(TokenType.EOF, "", length))
    return tokens


def _scan_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    parts: list[str] = []
    pos = start + 1
    length = len(source)

    while pos < length:
        char = source[pos]
        if char == quote:
            return Token(TokenType.STRING, "".join(parts), start), pos + 1
        if char == "\\":
            if pos + 1 >= length:
                break
            escaped = _ESCAPES.get(source[pos + 1])
            if escaped is None:
                raise LexError(f"Invalid escape sequence '\\{source[pos + 1]}'", pos)
            parts.append(escaped)
            pos += 2
        else:
            parts.append(char)
            pos += 1

    raise LexError("Unterminated string", start)


def _scan_number(source: str, start: int) -> tuple[Token, int]:
    length = len(source)
    pos = start
    if source[pos] == "-":
        pos += 1
        if pos >= length or source[pos] not in _DIGITS:
            raise LexError("Expected digit after '-'", start)

    while pos < length and source[pos] in _DIGITS:
        pos += 1

    if pos < length and source[pos] == ".":
        dot = pos
        pos += 1
        if pos >= length or source[pos] not in _DIGITS:
            raise LexError("Expected digit after '.'", dot)
        while pos < length and source[pos] in _DIGITS:
            pos += 1

    return Token(TokenType.NUMBER, source[start:pos], start), pos


def _scan_word(source: str, start: int) -> tuple[Token, int]:
    length = len(source)
    pos = start + 1
    while pos < length and source[pos] in _IDENT_PART:
        pos += 1

    text = source[start:pos]
    lowered = text.lower()
    if lowered in ("true", "false"):
        return Token(TokenType.BOOL, lowered, start), pos
    if lowered == "null":
        return Token(TokenType.NULL, "null", start), pos
    keyword = _KEYWORDS.get(lowered)
    if keyword is not None:
        return Token(keyword, text, start), pos
    return Token(TokenType.IDENT, text, start), pos
