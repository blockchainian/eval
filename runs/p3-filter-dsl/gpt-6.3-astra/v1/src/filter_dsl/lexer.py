from dataclasses import dataclass
from enum import Enum
from string import ascii_letters, digits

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


_IDENT_START = ascii_letters + "_"
_IDENT_CHARS = _IDENT_START + digits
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
_SYMBOLS = {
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
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}


def _read_string(source: str, start: int) -> tuple[str, int]:
    quote = source[start]
    pos = start + 1
    chars: list[str] = []

    while pos < len(source):
        char = source[pos]
        if char == quote:
            return "".join(chars), pos + 1

        if char == "\\":
            if pos + 1 == len(source) or source[pos + 1] not in _ESCAPES:
                raise LexError("Invalid escape sequence", pos)
            pos += 1
            char = _ESCAPES[source[pos]]

        chars.append(char)
        pos += 1

    raise LexError("Unterminated string", start)


def _scan_number(source: str, start: int) -> int:
    pos = start
    if source[pos] == "-":
        pos += 1
        if pos == len(source) or source[pos] not in digits:
            raise LexError("Expected a digit after '-'", start)

    while pos < len(source) and source[pos] in digits:
        pos += 1

    if pos < len(source) and source[pos] == ".":
        if pos + 1 == len(source) or source[pos + 1] not in digits:
            raise LexError("Expected a digit after '.'", pos)
        pos += 1
        while pos < len(source) and source[pos] in digits:
            pos += 1

    return pos


def tokenize(source: str) -> list[Token]:
    tokens: list[Token] = []
    pos = 0

    while pos < len(source):
        start = pos
        char = source[pos]
        if char in " \t\n\r":
            pos += 1
            continue

        if char in _IDENT_START:
            pos += 1
            while pos < len(source) and source[pos] in _IDENT_CHARS:
                pos += 1

            value = source[start:pos]
            lower = value.lower()
            kind = _KEYWORDS.get(lower, TokenType.IDENT)
            if kind in (TokenType.BOOL, TokenType.NULL):
                value = lower
        elif char in "\"'":
            kind = TokenType.STRING
            value, pos = _read_string(source, start)
        elif char in digits or char == "-":
            kind = TokenType.NUMBER
            pos = _scan_number(source, start)
            value = source[start:pos]
        else:
            pair = source[pos:pos + 2]
            value = pair if pair in _SYMBOLS else char
            if value not in _SYMBOLS:
                raise LexError(f"Unexpected character {char!r}", start)
            kind = _SYMBOLS[value]
            pos += len(value)

        tokens.append(Token(kind, value, start))

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens
