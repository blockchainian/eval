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


def _scan_string(source: str, start: int) -> tuple[str, int]:
    quote = source[start]
    chars: list[str] = []
    position = start + 1

    while position < len(source):
        char = source[position]
        if char == quote:
            return "".join(chars), position + 1

        if char == "\\":
            if position + 1 == len(source):
                break

            escaped = source[position + 1]
            if escaped not in _ESCAPES:
                raise LexError(f"Invalid escape \\{escaped}", position)

            char = _ESCAPES[escaped]
            position += 1

        chars.append(char)
        position += 1

    raise LexError("Unterminated string", start)


def _scan_number(source: str, start: int) -> int:
    position = start + int(source[start] == "-")
    first_digit = position

    while position < len(source) and source[position] in digits:
        position += 1

    if position == first_digit:
        raise LexError("Expected a digit after '-'", start)

    if position < len(source) and source[position] == ".":
        dot = position
        position += 1

        while position < len(source) and source[position] in digits:
            position += 1

        if position == dot + 1:
            raise LexError("Expected a digit after '.'", dot)

    return position


def tokenize(source: str) -> list[Token]:
    tokens: list[Token] = []
    position = 0

    while position < len(source):
        start = position
        char = source[start]
        position += 1

        if char in " \t\n\r":
            continue

        if char in _IDENT_START:
            while position < len(source) and source[position] in _IDENT_BODY:
                position += 1

            value = source[start:position]
            lower = value.lower()
            kind = _KEYWORDS.get(lower, TokenType.IDENT)
            if kind in (TokenType.BOOL, TokenType.NULL):
                value = lower
        elif char in "'\"":
            value, position = _scan_string(source, start)
            kind = TokenType.STRING
        elif char in digits or char == "-":
            position = _scan_number(source, start)
            value = source[start:position]
            kind = TokenType.NUMBER
        else:
            pair = source[start:start + 2]
            if len(pair) == 2 and pair in _SYMBOLS:
                position += 1
                value = pair
            elif char in _SYMBOLS:
                value = char
            else:
                raise LexError(f"Unexpected character {char!r}", start)

            kind = _SYMBOLS[value]

        tokens.append(Token(kind, value, start))

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens
