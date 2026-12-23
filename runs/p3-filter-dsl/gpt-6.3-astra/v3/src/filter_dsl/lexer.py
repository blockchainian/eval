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
_IDENT_BODY = _IDENT_START + digits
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
    cursor = start + 1
    characters: list[str] = []
    while cursor < len(source):
        char = source[cursor]
        if char == quote:
            return "".join(characters), cursor + 1
        if char == "\\":
            if cursor + 1 == len(source) or source[cursor + 1] not in _ESCAPES:
                raise LexError("Invalid string escape", cursor)
            cursor += 1
            char = _ESCAPES[source[cursor]]
        characters.append(char)
        cursor += 1

    raise LexError("Unterminated string", start)


def _scan_number(source: str, start: int) -> int:
    cursor = start
    if source[cursor] == "-":
        cursor += 1
        if cursor == len(source) or source[cursor] not in digits:
            raise LexError("Expected digits after '-'", start)

    while cursor < len(source) and source[cursor] in digits:
        cursor += 1

    if cursor < len(source) and source[cursor] == ".":
        cursor += 1
        if cursor == len(source) or source[cursor] not in digits:
            raise LexError("Expected fractional digits", cursor - 1)
        while cursor < len(source) and source[cursor] in digits:
            cursor += 1
    return cursor


def tokenize(source: str) -> list[Token]:
    tokens: list[Token] = []
    cursor = 0
    while cursor < len(source):
        start = cursor
        char = source[start]
        if char in " \t\n\r":
            cursor += 1
            continue

        if char in _IDENT_START:
            cursor += 1
            while cursor < len(source) and source[cursor] in _IDENT_BODY:
                cursor += 1
            text = source[start:cursor]
            lowercase = text.lower()
            kind = _KEYWORDS.get(lowercase, TokenType.IDENT)
            if kind in (TokenType.BOOL, TokenType.NULL):
                text = lowercase
        elif char in ("'", '"'):
            text, cursor = _read_string(source, start)
            kind = TokenType.STRING
        elif char in digits or char == "-":
            cursor = _scan_number(source, start)
            text = source[start:cursor]
            kind = TokenType.NUMBER
        else:
            pair = source[start:start + 2]
            text = pair if pair in _SYMBOLS else char
            if text not in _SYMBOLS:
                raise LexError(f"Unexpected character {char!r}", start)
            kind = _SYMBOLS[text]
            cursor += len(text)

        tokens.append(Token(kind, text, start))

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens
