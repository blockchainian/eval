"""Hand-written lexer for the filter DSL."""

from __future__ import annotations

import string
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
_DIGITS = frozenset(string.digits)
_IDENT_START = frozenset(string.ascii_letters + "_")
_IDENT_PART = _IDENT_START | _DIGITS

_KEYWORDS = {
    "and": TokenType.AND,
    "or": TokenType.OR,
    "not": TokenType.NOT,
    "in": TokenType.IN,
    "contains": TokenType.CONTAINS,
    "true": TokenType.BOOL,
    "false": TokenType.BOOL,
    "null": TokenType.NULL,
}

# Two-character operators come first so that they win over their prefixes.
_OPERATORS = (
    ("==", TokenType.EQ),
    ("!=", TokenType.NEQ),
    ("<=", TokenType.LTE),
    (">=", TokenType.GTE),
    ("<", TokenType.LT),
    (">", TokenType.GT),
    ("(", TokenType.LPAREN),
    (")", TokenType.RPAREN),
    ("[", TokenType.LBRACKET),
    ("]", TokenType.RBRACKET),
    (",", TokenType.COMMA),
    (".", TokenType.DOT),
)

_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}


def tokenize(source: str) -> list[Token]:
    """Split the source into tokens, ending with an EOF token."""
    tokens: list[Token] = []
    position = 0

    while position < len(source):
        char = source[position]
        if char in _WHITESPACE:
            position += 1
            continue

        if char in _IDENT_START:
            token, position = _scan_word(source, position)
        elif char in _DIGITS or char == "-":
            token, position = _scan_number(source, position)
        elif char == '"' or char == "'":
            token, position = _scan_string(source, position)
        else:
            token, position = _scan_operator(source, position)
        tokens.append(token)

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens


def _scan_word(source: str, start: int) -> tuple[Token, int]:
    end = start + 1
    while end < len(source) and source[end] in _IDENT_PART:
        end += 1

    word = source[start:end]
    keyword = word.lower()
    token_type = _KEYWORDS.get(keyword, TokenType.IDENT)
    if token_type is TokenType.BOOL or token_type is TokenType.NULL:
        word = keyword
    return Token(token_type, word, start), end


def _scan_number(source: str, start: int) -> tuple[Token, int]:
    digits_start = start + 1 if source[start] == "-" else start
    end = _skip_digits(source, digits_start)
    if end == digits_start:
        raise LexError("Expected a digit after '-'", start)

    if end < len(source) and source[end] == ".":
        fraction_start = end + 1
        end = _skip_digits(source, fraction_start)
        if end == fraction_start:
            raise LexError("Expected a digit after '.'", fraction_start - 1)

    return Token(TokenType.NUMBER, source[start:end], start), end


def _skip_digits(source: str, position: int) -> int:
    while position < len(source) and source[position] in _DIGITS:
        position += 1
    return position


def _scan_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    chars: list[str] = []
    position = start + 1

    while position < len(source):
        char = source[position]
        if char == quote:
            return Token(TokenType.STRING, "".join(chars), start), position + 1

        if char == "\\":
            if position + 1 >= len(source):
                break
            escaped = _ESCAPES.get(source[position + 1])
            if escaped is None:
                raise LexError("Invalid escape sequence", position)
            chars.append(escaped)
            position += 2
        else:
            chars.append(char)
            position += 1

    raise LexError("Unterminated string", start)


def _scan_operator(source: str, start: int) -> tuple[Token, int]:
    for text, token_type in _OPERATORS:
        if source.startswith(text, start):
            return Token(token_type, text, start), start + len(text)

    raise LexError(f"Unexpected character {source[start]!r}", start)
