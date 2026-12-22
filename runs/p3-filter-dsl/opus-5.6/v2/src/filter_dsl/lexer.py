"""Hand-written lexer for the filter DSL."""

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
_QUOTES = frozenset("\"'")

# str.isdigit() and str.isalpha() accept non-ASCII characters, so list them explicitly.
_DIGITS = frozenset("0123456789")
_IDENTIFIER_START = frozenset("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_")
_IDENTIFIER_PART = _IDENTIFIER_START | _DIGITS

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
    """Split source into tokens, ending with an EOF token."""
    tokens: list[Token] = []
    position = 0

    while position < len(source):
        character = source[position]

        if character in _WHITESPACE:
            position += 1
            continue

        if character in _IDENTIFIER_START:
            token, position = _scan_word(source, position)
        elif character in _QUOTES:
            token, position = _scan_string(source, position)
        elif character in _DIGITS or character == "-":
            token, position = _scan_number(source, position)
        else:
            token, position = _scan_symbol(source, position)

        tokens.append(token)

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens


# Each scanner returns the token starting at `start` and the offset just after it.


def _scan_word(source: str, start: int) -> tuple[Token, int]:
    end = start + 1
    while end < len(source) and source[end] in _IDENTIFIER_PART:
        end += 1

    word = source[start:end]
    keyword = word.lower()

    if keyword in _LITERAL_KEYWORDS:
        return Token(_LITERAL_KEYWORDS[keyword], keyword, start), end

    if keyword in _OPERATOR_KEYWORDS:
        return Token(_OPERATOR_KEYWORDS[keyword], word, start), end

    return Token(TokenType.IDENT, word, start), end


def _scan_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    characters: list[str] = []
    position = start + 1

    while position < len(source):
        character = source[position]

        if character == quote:
            return Token(TokenType.STRING, "".join(characters), start), position + 1

        if character != "\\":
            characters.append(character)
            position += 1
            continue

        if position + 1 == len(source):
            break

        escape = source[position + 1]
        if escape not in _ESCAPED_CHARACTERS:
            raise LexError(f"Invalid escape character {escape!r}", position)

        characters.append(_ESCAPED_CHARACTERS[escape])
        position += 2

    raise LexError("Unterminated string", start)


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
            raise LexError("Expected a digit after '.'", dot_position)

    return Token(TokenType.NUMBER, source[start:end], start), end


def _skip_digits(source: str, start: int) -> int:
    end = start
    while end < len(source) and source[end] in _DIGITS:
        end += 1
    return end


def _scan_symbol(source: str, start: int) -> tuple[Token, int]:
    two_characters = source[start : start + 2]
    if two_characters in _TWO_CHARACTER_SYMBOLS:
        token_type = _TWO_CHARACTER_SYMBOLS[two_characters]
        return Token(token_type, two_characters, start), start + 2

    character = source[start]
    if character in _ONE_CHARACTER_SYMBOLS:
        return Token(_ONE_CHARACTER_SYMBOLS[character], character, start), start + 1

    raise LexError(f"Unexpected character {character!r}", start)
