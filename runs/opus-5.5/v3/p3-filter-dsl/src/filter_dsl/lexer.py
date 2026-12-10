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

_KEYWORDS: dict[str, TokenType] = {
    "and": TokenType.AND,
    "or": TokenType.OR,
    "not": TokenType.NOT,
    "in": TokenType.IN,
    "contains": TokenType.CONTAINS,
    "true": TokenType.BOOL,
    "false": TokenType.BOOL,
    "null": TokenType.NULL,
}

# Two-character operators are checked before single-character ones.
_TWO_CHAR_OPERATORS: dict[str, TokenType] = {
    "==": TokenType.EQ,
    "!=": TokenType.NEQ,
    "<=": TokenType.LTE,
    ">=": TokenType.GTE,
}

_ONE_CHAR_OPERATORS: dict[str, TokenType] = {
    "(": TokenType.LPAREN,
    ")": TokenType.RPAREN,
    "[": TokenType.LBRACKET,
    "]": TokenType.RBRACKET,
    ",": TokenType.COMMA,
    ".": TokenType.DOT,
    "<": TokenType.LT,
    ">": TokenType.GT,
}

_ESCAPES: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


def tokenize(source: str) -> list[Token]:
    """Split ``source`` into tokens, always ending with an EOF token."""
    tokens: list[Token] = []
    pos = 0
    length = len(source)

    while pos < length:
        char = source[pos]

        if char in _WHITESPACE:
            pos += 1
        elif char in _IDENT_START:
            token, pos = _scan_word(source, pos)
            tokens.append(token)
        elif char in _DIGITS or char == "-":
            token, pos = _scan_number(source, pos)
            tokens.append(token)
        elif char == '"' or char == "'":
            token, pos = _scan_string(source, pos)
            tokens.append(token)
        elif source[pos : pos + 2] in _TWO_CHAR_OPERATORS:
            text = source[pos : pos + 2]
            tokens.append(Token(_TWO_CHAR_OPERATORS[text], text, pos))
            pos += 2
        elif char in _ONE_CHAR_OPERATORS:
            tokens.append(Token(_ONE_CHAR_OPERATORS[char], char, pos))
            pos += 1
        else:
            raise LexError(f"Unexpected character {char!r}", pos)

    tokens.append(Token(TokenType.EOF, "", length))
    return tokens


def _scan_word(source: str, start: int) -> tuple[Token, int]:
    end = start + 1
    while end < len(source) and source[end] in _IDENT_PART:
        end += 1

    text = source[start:end]
    keyword = _KEYWORDS.get(text.lower())
    if keyword is None:
        return Token(TokenType.IDENT, text, start), end

    if keyword in (TokenType.BOOL, TokenType.NULL):
        return Token(keyword, text.lower(), start), end

    return Token(keyword, text, start), end


def _scan_number(source: str, start: int) -> tuple[Token, int]:
    end = start
    if source[end] == "-":
        end += 1

    end = _skip_digits(source, end)
    if end == start + 1 and source[start] == "-":
        raise LexError("Expected digit after '-'", start)

    if end < len(source) and source[end] == ".":
        fraction_end = _skip_digits(source, end + 1)
        if fraction_end == end + 1:
            raise LexError("Expected digit after decimal point", end)
        end = fraction_end

    return Token(TokenType.NUMBER, source[start:end], start), end


def _skip_digits(source: str, pos: int) -> int:
    while pos < len(source) and source[pos] in _DIGITS:
        pos += 1
    return pos


def _scan_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    chars: list[str] = []
    pos = start + 1

    while pos < len(source):
        char = source[pos]

        if char == quote:
            return Token(TokenType.STRING, "".join(chars), start), pos + 1

        if char == "\\":
            if pos + 1 >= len(source):
                break
            escaped = _ESCAPES.get(source[pos + 1])
            if escaped is None:
                raise LexError(f"Invalid escape sequence '\\{source[pos + 1]}'", pos)
            chars.append(escaped)
            pos += 2
        else:
            chars.append(char)
            pos += 1

    raise LexError("Unterminated string", start)
