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
_IDENT_CONTINUE = _IDENT_START + digits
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
    chars: list[str] = []
    i = start + 1
    while i < len(source):
        char = source[i]
        if char == quote:
            return "".join(chars), i + 1

        if char == "\\":
            if i + 1 == len(source) or source[i + 1] not in _ESCAPES:
                raise LexError("Invalid escape sequence", i)
            i += 1
            char = _ESCAPES[source[i]]

        chars.append(char)
        i += 1

    raise LexError("Unterminated string", start)


def _scan_number(source: str, start: int) -> int:
    i = start
    if source[i] == "-":
        i += 1
        if i == len(source) or source[i] not in digits:
            raise LexError("Expected a digit after '-'", start)

    while i < len(source) and source[i] in digits:
        i += 1

    if i < len(source) and source[i] == ".":
        if i + 1 == len(source) or source[i + 1] not in digits:
            raise LexError("Expected a digit after '.'", i)
        i += 1
        while i < len(source) and source[i] in digits:
            i += 1

    return i


def tokenize(source: str) -> list[Token]:
    tokens: list[Token] = []
    i = 0
    while i < len(source):
        char = source[i]
        if char in " \t\n\r":
            i += 1
            continue

        start = i
        if char in _IDENT_START:
            i += 1
            while i < len(source) and source[i] in _IDENT_CONTINUE:
                i += 1
            value = source[start:i]
            keyword = value.lower()
            kind = _KEYWORDS.get(keyword, TokenType.IDENT)
            if kind in (TokenType.BOOL, TokenType.NULL):
                value = keyword
        elif char in "'\"":
            kind = TokenType.STRING
            value, i = _read_string(source, start)
        elif char in digits or char == "-":
            kind = TokenType.NUMBER
            i = _scan_number(source, start)
            value = source[start:i]
        else:
            pair = source[i:i + 2]
            value = pair if pair in _SYMBOLS else char
            if value not in _SYMBOLS:
                raise LexError(f"Unexpected character {char!r}", start)
            kind = _SYMBOLS[value]
            i += len(value)

        tokens.append(Token(kind, value, start))

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens
