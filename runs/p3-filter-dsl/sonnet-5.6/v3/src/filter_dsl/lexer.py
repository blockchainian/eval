"""Hand-written lexer for the filter DSL."""

import re
from dataclasses import dataclass
from enum import Enum

from filter_dsl.errors import LexError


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


_WHITESPACE_CHARS = frozenset(" \t\n\r")
_QUOTE_CHARS = frozenset("\"'")

# Explicit ASCII classes: str.isalpha and str.isdigit also accept non-ASCII characters.
_WORD_PATTERN = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_NUMBER_PATTERN = re.compile(r"-?[0-9]+(\.[0-9]*)?")

_TOKEN_TYPE_BY_KEYWORD = {
    "and": TokenType.AND,
    "or": TokenType.OR,
    "not": TokenType.NOT,
    "in": TokenType.IN,
    "contains": TokenType.CONTAINS,
    "true": TokenType.BOOL,
    "false": TokenType.BOOL,
    "null": TokenType.NULL,
}

# Keywords whose token value is normalized to lowercase.
_LITERAL_KEYWORD_TYPES = frozenset({TokenType.BOOL, TokenType.NULL})

_TOKEN_TYPE_BY_SYMBOL = {
    "==": TokenType.EQ,
    "!=": TokenType.NEQ,
    "<=": TokenType.LTE,
    ">=": TokenType.GTE,
    "<": TokenType.LT,
    ">": TokenType.GT,
    "(": TokenType.LPAREN,
    ")": TokenType.RPAREN,
    "[": TokenType.LBRACKET,
    "]": TokenType.RBRACKET,
    ",": TokenType.COMMA,
    ".": TokenType.DOT,
}

_CHAR_BY_ESCAPE_CODE = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}


def tokenize(source: str) -> list[Token]:
    """Split source into tokens, always ending with an EOF token.

    Raises LexError on malformed input.
    """
    tokens: list[Token] = []
    position = 0

    while position < len(source):
        char = source[position]

        if char in _WHITESPACE_CHARS:
            position += 1
            continue

        if char in _QUOTE_CHARS:
            string_content, end_position = _scan_string(source, position)
            tokens.append(Token(TokenType.STRING, string_content, position))
            position = end_position
            continue

        if word_match := _WORD_PATTERN.match(source, position):
            word = word_match.group()
            keyword = word.lower()
            word_type = _TOKEN_TYPE_BY_KEYWORD.get(keyword, TokenType.IDENT)
            word_value = keyword if word_type in _LITERAL_KEYWORD_TYPES else word
            tokens.append(Token(word_type, word_value, position))
            position = word_match.end()
            continue

        if number_match := _NUMBER_PATTERN.match(source, position):
            number_text = number_match.group()
            if number_text.endswith("."):
                raise LexError("Expected digits after decimal point", number_match.end() - 1)
            tokens.append(Token(TokenType.NUMBER, number_text, position))
            position = number_match.end()
            continue

        symbol = source[position : position + 2]
        if symbol not in _TOKEN_TYPE_BY_SYMBOL:
            symbol = char
        if symbol not in _TOKEN_TYPE_BY_SYMBOL:
            raise LexError(f"Unexpected character {char!r}", position)
        tokens.append(Token(_TOKEN_TYPE_BY_SYMBOL[symbol], symbol, position))
        position += len(symbol)

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens


def _scan_string(source: str, quote_position: int) -> tuple[str, int]:
    """Return the unescaped content and the position just past the closing quote."""
    quote_char = source[quote_position]
    content_chars: list[str] = []
    position = quote_position + 1

    while position < len(source):
        char = source[position]

        if char == quote_char:
            return "".join(content_chars), position + 1

        if char != "\\":
            content_chars.append(char)
            position += 1
            continue

        # A backslash that ends the source leaves the string unterminated.
        if position + 1 == len(source):
            break

        escape_code = source[position + 1]
        if escape_code not in _CHAR_BY_ESCAPE_CODE:
            raise LexError(f"Invalid escape sequence \\{escape_code}", position)
        content_chars.append(_CHAR_BY_ESCAPE_CODE[escape_code])
        position += 2

    raise LexError("Unterminated string", quote_position)
