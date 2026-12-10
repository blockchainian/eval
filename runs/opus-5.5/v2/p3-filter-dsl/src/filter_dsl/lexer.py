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
_IDENT_START = frozenset("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_")
_DIGITS = frozenset("0123456789")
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
    """Split ``source`` into tokens, ending with an EOF token."""
    tokens: list[Token] = []
    pos = 0

    while pos < len(source):
        char = source[pos]

        if char in _WHITESPACE:
            pos += 1
            continue

        if char in _IDENT_START:
            token, pos = _scan_identifier(source, pos)
        elif char in _DIGITS or char == "-":
            token, pos = _scan_number(source, pos)
        elif char in ("'", '"'):
            token, pos = _scan_string(source, pos)
        elif source[pos : pos + 2] in _TWO_CHAR_OPERATORS:
            token = Token(_TWO_CHAR_OPERATORS[source[pos : pos + 2]], source[pos : pos + 2], pos)
            pos += 2
        elif char in _ONE_CHAR_OPERATORS:
            token = Token(_ONE_CHAR_OPERATORS[char], char, pos)
            pos += 1
        else:
            raise LexError(f"Unexpected character {char!r}", pos)

        tokens.append(token)

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens


def _scan_identifier(source: str, start: int) -> tuple[Token, int]:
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
    end = _scan_digits(source, end, "Expected digit after '-'", start)

    if end < len(source) and source[end] == ".":
        end = _scan_digits(source, end + 1, "Expected digit after '.'", end)

    return Token(TokenType.NUMBER, source[start:end], start), end


def _scan_digits(source: str, start: int, message: str, error_position: int) -> int:
    end = start
    while end < len(source) and source[end] in _DIGITS:
        end += 1

    if end == start:
        raise LexError(message, error_position)
    return end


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
            continue

        chars.append(char)
        pos += 1

    raise LexError("Unterminated string", start)
