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


_IDENTIFIER_START = ascii_letters + "_"
_IDENTIFIER_CONTINUE = _IDENTIFIER_START + digits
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


def _read_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    cursor = start + 1
    content: list[str] = []
    while cursor < len(source):
        char = source[cursor]
        if char == quote:
            return Token(TokenType.STRING, "".join(content), start), cursor + 1
        if char == "\\":
            if cursor + 1 == len(source):
                break
            escaped = _ESCAPES.get(source[cursor + 1])
            if escaped is None:
                raise LexError("Invalid escape sequence", cursor)
            content.append(escaped)
            cursor += 2
        else:
            content.append(char)
            cursor += 1
    raise LexError("Unterminated string", start)


def _read_digits(source: str, cursor: int) -> int:
    while cursor < len(source) and source[cursor] in digits:
        cursor += 1
    return cursor


def _read_number(source: str, start: int) -> tuple[Token, int]:
    whole_start = start + int(source[start] == "-")
    cursor = _read_digits(source, whole_start)
    if cursor == whole_start:
        raise LexError("Expected digits after '-'", start)
    if cursor < len(source) and source[cursor] == ".":
        fraction_start = cursor + 1
        cursor = _read_digits(source, fraction_start)
        if cursor == fraction_start:
            raise LexError("Expected digits after decimal point", fraction_start - 1)
    return Token(TokenType.NUMBER, source[start:cursor], start), cursor


def tokenize(source: str) -> list[Token]:
    tokens: list[Token] = []
    cursor = 0
    while cursor < len(source):
        char = source[cursor]
        if char in " \t\n\r":
            cursor += 1
            continue

        start = cursor
        if char in _IDENTIFIER_START:
            cursor += 1
            while cursor < len(source) and source[cursor] in _IDENTIFIER_CONTINUE:
                cursor += 1
            value = source[start:cursor]
            kind = _KEYWORDS.get(value.lower(), TokenType.IDENT)
            if kind in (TokenType.BOOL, TokenType.NULL):
                value = value.lower()
            token = Token(kind, value, start)
        elif char in "'\"":
            token, cursor = _read_string(source, start)
        elif char in digits or char == "-":
            token, cursor = _read_number(source, start)
        else:
            pair = source[cursor:cursor + 2]
            symbol = pair if len(pair) == 2 and pair in _SYMBOLS else char
            kind = _SYMBOLS.get(symbol)
            if kind is None:
                raise LexError(f"Unexpected character {char!r}", start)
            token = Token(kind, symbol, start)
            cursor += len(symbol)
        tokens.append(token)

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens
