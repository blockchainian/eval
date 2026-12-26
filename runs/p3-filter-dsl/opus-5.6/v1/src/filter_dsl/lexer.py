"""Hand-written, single-pass lexer for the filter DSL."""

import string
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


# Explicit ASCII sets: str.isalpha() and str.isdigit() also accept other Unicode characters.
_WHITESPACE: frozenset[str] = frozenset(" \t\n\r")
_DIGITS: frozenset[str] = frozenset(string.digits)
_IDENTIFIER_START: frozenset[str] = frozenset(string.ascii_letters + "_")
_IDENTIFIER_PART: frozenset[str] = _IDENTIFIER_START | _DIGITS
_QUOTES: frozenset[str] = frozenset("\"'")

_OPERATOR_KEYWORDS: dict[str, TokenType] = {
    "and": TokenType.AND,
    "or": TokenType.OR,
    "not": TokenType.NOT,
    "in": TokenType.IN,
    "contains": TokenType.CONTAINS,
}

_LITERAL_KEYWORDS: dict[str, TokenType] = {
    "true": TokenType.BOOL,
    "false": TokenType.BOOL,
    "null": TokenType.NULL,
}

_TWO_CHARACTER_SYMBOLS: dict[str, TokenType] = {
    "==": TokenType.EQ,
    "!=": TokenType.NEQ,
    "<=": TokenType.LTE,
    ">=": TokenType.GTE,
}

_ONE_CHARACTER_SYMBOLS: dict[str, TokenType] = {
    "(": TokenType.LPAREN,
    ")": TokenType.RPAREN,
    "[": TokenType.LBRACKET,
    "]": TokenType.RBRACKET,
    ",": TokenType.COMMA,
    ".": TokenType.DOT,
    "<": TokenType.LT,
    ">": TokenType.GT,
}

_ESCAPED_CHARACTERS: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


def tokenize(source: str) -> list[Token]:
    """Split source into tokens, always ending with an EOF token."""
    tokens: list[Token] = []
    position = 0

    while position < len(source):
        character = source[position]

        if character in _WHITESPACE:
            position += 1
            continue

        if character in _IDENTIFIER_START:
            token, position = _scan_word(source, position)
        elif character in _DIGITS or character == "-":
            token, position = _scan_number(source, position)
        elif character in _QUOTES:
            token, position = _scan_string(source, position)
        else:
            token, position = _scan_symbol(source, position)

        tokens.append(token)

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens


# Each scanner returns its token and the position just after it.


def _scan_word(source: str, start: int) -> tuple[Token, int]:
    end = _skip_characters(source, start, _IDENTIFIER_PART)
    word = source[start:end]
    lowercase_word = word.lower()

    if lowercase_word in _LITERAL_KEYWORDS:
        return Token(_LITERAL_KEYWORDS[lowercase_word], lowercase_word, start), end

    token_type = _OPERATOR_KEYWORDS.get(lowercase_word, TokenType.IDENT)
    return Token(token_type, word, start), end


def _scan_number(source: str, start: int) -> tuple[Token, int]:
    integer_start = start + 1 if source[start] == "-" else start
    end = _skip_characters(source, integer_start, _DIGITS)

    if end == integer_start:
        raise LexError("Expected a digit after '-'", start)

    if source.startswith(".", end):
        fraction_start = end + 1
        end = _skip_characters(source, fraction_start, _DIGITS)

        if end == fraction_start:
            raise LexError("Expected a digit after the decimal point", start)

    return Token(TokenType.NUMBER, source[start:end], start), end


def _scan_string(source: str, start: int) -> tuple[Token, int]:
    closing_quote = source[start]
    unescaped_characters: list[str] = []
    position = start + 1

    while position < len(source):
        character = source[position]

        if character == closing_quote:
            return Token(TokenType.STRING, "".join(unescaped_characters), start), position + 1

        if character != "\\":
            unescaped_characters.append(character)
            position += 1
            continue

        # A backslash that ends the input leaves the string unterminated.
        if position + 1 == len(source):
            break

        escape_code = source[position + 1]
        if escape_code not in _ESCAPED_CHARACTERS:
            raise LexError(f"Invalid escape sequence '\\{escape_code}'", position)

        unescaped_characters.append(_ESCAPED_CHARACTERS[escape_code])
        position += 2

    raise LexError("Unterminated string", start)


def _scan_symbol(source: str, start: int) -> tuple[Token, int]:
    two_characters = source[start : start + 2]
    if two_characters in _TWO_CHARACTER_SYMBOLS:
        return Token(_TWO_CHARACTER_SYMBOLS[two_characters], two_characters, start), start + 2

    character = source[start]
    if character in _ONE_CHARACTER_SYMBOLS:
        return Token(_ONE_CHARACTER_SYMBOLS[character], character, start), start + 1

    raise LexError(f"Unexpected character {character!r}", start)


def _skip_characters(source: str, start: int, allowed_characters: frozenset[str]) -> int:
    """Return the first position at or after start whose character is not allowed."""
    position = start
    while position < len(source) and source[position] in allowed_characters:
        position += 1

    return position
