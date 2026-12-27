"""Hand-written lexer that turns filter source text into tokens."""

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


# Explicit ASCII sets: str.isalpha and str.isdigit also accept non-ASCII characters.
_WHITESPACE_CHARS = frozenset(" \t\n\r")
_DIGIT_CHARS = frozenset("0123456789")
_IDENT_START_CHARS = frozenset("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_")
_IDENT_CHARS = _IDENT_START_CHARS | _DIGIT_CHARS

_TOKEN_TYPE_BY_KEYWORD: dict[str, TokenType] = {
    "and": TokenType.AND,
    "or": TokenType.OR,
    "not": TokenType.NOT,
    "in": TokenType.IN,
    "contains": TokenType.CONTAINS,
    "true": TokenType.BOOL,
    "false": TokenType.BOOL,
    "null": TokenType.NULL,
}

_TOKEN_TYPE_BY_SYMBOL: dict[str, TokenType] = {
    "(": TokenType.LPAREN,
    ")": TokenType.RPAREN,
    "[": TokenType.LBRACKET,
    "]": TokenType.RBRACKET,
    ",": TokenType.COMMA,
    ".": TokenType.DOT,
    "==": TokenType.EQ,
    "!=": TokenType.NEQ,
    "<": TokenType.LT,
    "<=": TokenType.LTE,
    ">": TokenType.GT,
    ">=": TokenType.GTE,
}

_CHAR_BY_ESCAPE: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


def tokenize(source: str) -> list[Token]:
    """Split source into tokens, ending with an EOF token.

    Raises LexError when the source contains invalid text.
    """
    tokens: list[Token] = []
    position = 0

    while position < len(source):
        char = source[position]

        if char in _WHITESPACE_CHARS:
            position += 1
            continue

        if char in _IDENT_START_CHARS:
            token, position = _scan_word(source, position)
        elif char in _DIGIT_CHARS or char == "-":
            token, position = _scan_number(source, position)
        elif char in "\"'":
            token, position = _scan_string(source, position)
        else:
            token, position = _scan_symbol(source, position)

        tokens.append(token)

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens


# Each scanner returns the token starting at `start` and the offset just past it.


def _scan_word(source: str, start: int) -> tuple[Token, int]:
    end = _skip_chars(source, start, _IDENT_CHARS)
    word = source[start:end]
    keyword = word.lower()
    token_type = _TOKEN_TYPE_BY_KEYWORD.get(keyword, TokenType.IDENT)

    # Only literal keywords are normalized; other words keep their source spelling.
    if token_type in (TokenType.BOOL, TokenType.NULL):
        word = keyword

    return Token(token_type, word, start), end


def _scan_number(source: str, start: int) -> tuple[Token, int]:
    integer_start = start + 1 if source[start] == "-" else start
    end = _skip_chars(source, integer_start, _DIGIT_CHARS)
    if end == integer_start:
        raise LexError("Expected a digit after '-'", start)

    if source.startswith(".", end):
        dot_position = end
        end = _skip_chars(source, dot_position + 1, _DIGIT_CHARS)
        if end == dot_position + 1:
            raise LexError("Expected a digit after '.'", dot_position)

    return Token(TokenType.NUMBER, source[start:end], start), end


def _scan_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    unescaped_chars: list[str] = []
    position = start + 1

    while position < len(source):
        char = source[position]

        if char == quote:
            return Token(TokenType.STRING, "".join(unescaped_chars), start), position + 1

        if char == "\\":
            # A trailing backslash leaves the string unterminated.
            if position + 1 == len(source):
                break

            escape = source[position + 1]
            if escape not in _CHAR_BY_ESCAPE:
                raise LexError(f"Invalid escape sequence '\\{escape}'", position)

            unescaped_chars.append(_CHAR_BY_ESCAPE[escape])
            position += 2
        else:
            unescaped_chars.append(char)
            position += 1

    raise LexError("Unterminated string", start)


def _scan_symbol(source: str, start: int) -> tuple[Token, int]:
    # Try the longest symbol first so that "<=" is not read as "<".
    for length in (2, 1):
        symbol = source[start : start + length]
        if symbol in _TOKEN_TYPE_BY_SYMBOL:
            return Token(_TOKEN_TYPE_BY_SYMBOL[symbol], symbol, start), start + len(symbol)

    raise LexError(f"Unexpected character {source[start]!r}", start)


def _skip_chars(source: str, start: int, allowed_chars: frozenset[str]) -> int:
    end = start
    while end < len(source) and source[end] in allowed_chars:
        end += 1
    return end
