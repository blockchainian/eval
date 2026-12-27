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


def tokenize(source: str) -> list[Token]:
    """Split filter source into tokens, always ending with an EOF token."""
    tokens: list[Token] = []
    position = 0

    while position < len(source):
        char = source[position]

        if char in _WHITESPACE_CHARS:
            position += 1
            continue

        if char in _IDENTIFIER_START_CHARS:
            token, position = _scan_word(source, position)
        elif char in _DIGIT_CHARS or char == "-":
            token, position = _scan_number(source, position)
        elif char in _QUOTE_CHARS:
            token, position = _scan_string(source, position)
        else:
            token, position = _scan_symbol(source, position)

        tokens.append(token)

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens


# Explicit ASCII sets: str.isalpha() and str.isdigit() also accept other Unicode characters.
_WHITESPACE_CHARS = frozenset(" \t\n\r")
_DIGIT_CHARS = frozenset("0123456789")
_IDENTIFIER_START_CHARS = frozenset("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_")
_IDENTIFIER_CHARS = _IDENTIFIER_START_CHARS | _DIGIT_CHARS
_QUOTE_CHARS = frozenset("\"'")

_OPERATOR_KEYWORD_TYPES: dict[str, TokenType] = {
    "and": TokenType.AND,
    "or": TokenType.OR,
    "not": TokenType.NOT,
    "in": TokenType.IN,
    "contains": TokenType.CONTAINS,
}

_LITERAL_KEYWORD_TYPES: dict[str, TokenType] = {
    "true": TokenType.BOOL,
    "false": TokenType.BOOL,
    "null": TokenType.NULL,
}

_TWO_CHAR_SYMBOL_TYPES: dict[str, TokenType] = {
    "==": TokenType.EQ,
    "!=": TokenType.NEQ,
    "<=": TokenType.LTE,
    ">=": TokenType.GTE,
}

_ONE_CHAR_SYMBOL_TYPES: dict[str, TokenType] = {
    "(": TokenType.LPAREN,
    ")": TokenType.RPAREN,
    "[": TokenType.LBRACKET,
    "]": TokenType.RBRACKET,
    ",": TokenType.COMMA,
    ".": TokenType.DOT,
    "<": TokenType.LT,
    ">": TokenType.GT,
}

_ESCAPED_CHAR_BY_CODE: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


# Each scanner returns the token starting at `start` and the position just after it.


def _scan_word(source: str, start: int) -> tuple[Token, int]:
    end = start + 1
    while end < len(source) and source[end] in _IDENTIFIER_CHARS:
        end += 1

    word = source[start:end]
    keyword = word.lower()

    if keyword in _LITERAL_KEYWORD_TYPES:
        return Token(_LITERAL_KEYWORD_TYPES[keyword], keyword, start), end

    word_type = _OPERATOR_KEYWORD_TYPES.get(keyword, TokenType.IDENT)
    return Token(word_type, word, start), end


def _scan_number(source: str, start: int) -> tuple[Token, int]:
    integer_start = start + 1 if source[start] == "-" else start
    end = _skip_digits(source, integer_start)
    if end == integer_start:
        raise LexError("Expected a digit after '-'", start)

    if end < len(source) and source[end] == ".":
        dot_position = end
        end = _skip_digits(source, dot_position + 1)
        if end == dot_position + 1:
            raise LexError("Expected a digit after '.' in number", dot_position)

    return Token(TokenType.NUMBER, source[start:end], start), end


def _skip_digits(source: str, start: int) -> int:
    end = start
    while end < len(source) and source[end] in _DIGIT_CHARS:
        end += 1
    return end


def _scan_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    unescaped_chars: list[str] = []
    position = start + 1

    while position < len(source):
        char = source[position]

        if char == quote:
            return Token(TokenType.STRING, "".join(unescaped_chars), start), position + 1

        if char != "\\":
            unescaped_chars.append(char)
            position += 1
            continue

        # A backslash ending the source leaves the string unterminated.
        if position + 1 == len(source):
            break

        escape_code = source[position + 1]
        if escape_code not in _ESCAPED_CHAR_BY_CODE:
            raise LexError(f"Invalid escape sequence '\\{escape_code}'", position)

        unescaped_chars.append(_ESCAPED_CHAR_BY_CODE[escape_code])
        position += 2

    raise LexError("Unterminated string", start)


def _scan_symbol(source: str, start: int) -> tuple[Token, int]:
    two_char_symbol = source[start : start + 2]
    if two_char_symbol in _TWO_CHAR_SYMBOL_TYPES:
        return Token(_TWO_CHAR_SYMBOL_TYPES[two_char_symbol], two_char_symbol, start), start + 2

    char = source[start]
    if char in _ONE_CHAR_SYMBOL_TYPES:
        return Token(_ONE_CHAR_SYMBOL_TYPES[char], char, start), start + 1

    raise LexError(f"Unexpected character {char!r}", start)
