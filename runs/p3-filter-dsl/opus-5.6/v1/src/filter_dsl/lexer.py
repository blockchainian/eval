"""Hand-written lexer for the filter DSL."""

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

_OPERATOR_KEYWORDS = {
    "and": TokenType.AND,
    "or": TokenType.OR,
    "not": TokenType.NOT,
    "in": TokenType.IN,
    "contains": TokenType.CONTAINS,
}
_LITERAL_KEYWORDS = {
    "true": TokenType.BOOL,
    "false": TokenType.BOOL,
    "null": TokenType.NULL,
}

_TWO_CHAR_SYMBOLS = {
    "==": TokenType.EQ,
    "!=": TokenType.NEQ,
    "<=": TokenType.LTE,
    ">=": TokenType.GTE,
}
_ONE_CHAR_SYMBOLS = {
    "(": TokenType.LPAREN,
    ")": TokenType.RPAREN,
    "[": TokenType.LBRACKET,
    "]": TokenType.RBRACKET,
    ",": TokenType.COMMA,
    ".": TokenType.DOT,
    "<": TokenType.LT,
    ">": TokenType.GT,
}

_ESCAPES = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


def tokenize(source: str) -> list[Token]:
    """Split ``source`` into tokens, ending with an EOF token."""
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
        elif char in ('"', "'"):
            token, position = _scan_string(source, position)
        else:
            token, position = _scan_symbol(source, position)

        tokens.append(token)

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens


# Each scanner returns its token and the offset just past it.


def _scan_word(source: str, start: int) -> tuple[Token, int]:
    end = start + 1
    while end < len(source) and source[end] in _IDENT_PART:
        end += 1

    word = source[start:end]
    keyword = word.lower()

    if keyword in _LITERAL_KEYWORDS:
        return Token(_LITERAL_KEYWORDS[keyword], keyword, start), end

    token_type = _OPERATOR_KEYWORDS.get(keyword, TokenType.IDENT)
    return Token(token_type, word, start), end


def _scan_number(source: str, start: int) -> tuple[Token, int]:
    integer_start = start + 1 if source[start] == "-" else start
    end = _skip_digits(source, integer_start)
    if end == integer_start:
        raise LexError("Expected a digit after '-'", start)

    if end < len(source) and source[end] == ".":
        dot_position = end
        fraction_start = dot_position + 1
        end = _skip_digits(source, fraction_start)
        if end == fraction_start:
            raise LexError("Expected a digit after the decimal point", dot_position)

    return Token(TokenType.NUMBER, source[start:end], start), end


def _skip_digits(source: str, position: int) -> int:
    while position < len(source) and source[position] in _DIGITS:
        position += 1
    return position


def _scan_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    characters: list[str] = []
    position = start + 1

    while position < len(source):
        char = source[position]

        if char == quote:
            return Token(TokenType.STRING, "".join(characters), start), position + 1

        if char != "\\":
            characters.append(char)
            position += 1
            continue

        if position + 1 == len(source):
            break

        escaped_char = source[position + 1]
        if escaped_char not in _ESCAPES:
            raise LexError(f"Invalid escape sequence '\\{escaped_char}'", position)
        characters.append(_ESCAPES[escaped_char])
        position += 2

    raise LexError("Unterminated string", start)


def _scan_symbol(source: str, start: int) -> tuple[Token, int]:
    two_chars = source[start : start + 2]
    if two_chars in _TWO_CHAR_SYMBOLS:
        return Token(_TWO_CHAR_SYMBOLS[two_chars], two_chars, start), start + 2

    one_char = source[start]
    if one_char in _ONE_CHAR_SYMBOLS:
        return Token(_ONE_CHAR_SYMBOLS[one_char], one_char, start), start + 1

    raise LexError(f"Unexpected character {one_char!r}", start)
