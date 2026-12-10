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


_IDENTIFIER_START = frozenset(ascii_letters + "_")
_IDENTIFIER_BODY = _IDENTIFIER_START.union(digits)
_DIGITS = frozenset(digits)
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


def _scan_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    chars: list[str] = []
    position = start + 1

    while position < len(source):
        char = source[position]
        if char == quote:
            return Token(TokenType.STRING, "".join(chars), start), position + 1
        if char == "\\":
            escaped = source[position + 1:position + 2]
            if not escaped:
                break
            if escaped not in _ESCAPES:
                raise LexError(f"Invalid escape sequence: \\{escaped}", position)
            char = _ESCAPES[escaped]
            position += 1
        chars.append(char)
        position += 1

    raise LexError("Unterminated string", start)


def _scan_number(source: str, start: int) -> int:
    position = start + (source[start] == "-")
    if position == len(source) or source[position] not in _DIGITS:
        raise LexError("Expected a digit after '-'", start)

    while position < len(source) and source[position] in _DIGITS:
        position += 1

    if position < len(source) and source[position] == ".":
        dot = position
        position += 1
        while position < len(source) and source[position] in _DIGITS:
            position += 1
        if position == dot + 1:
            raise LexError("Expected a digit after the decimal point", dot)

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
        if char in _IDENTIFIER_START:
            while position < len(source) and source[position] in _IDENTIFIER_BODY:
                position += 1
            value = source[start:position]
            normalized = value.lower()
            kind = _KEYWORDS.get(normalized, TokenType.IDENT)
            if kind in (TokenType.BOOL, TokenType.NULL):
                value = normalized
            tokens.append(Token(kind, value, start))
        elif char in ('"', "'"):
            token, position = _scan_string(source, start)
            tokens.append(token)
        elif char in _DIGITS or char == "-":
            position = _scan_number(source, start)
            tokens.append(Token(TokenType.NUMBER, source[start:position], start))
        else:
            pair = source[start:start + 2]
            if len(pair) == 2 and pair in _SYMBOLS:
                tokens.append(Token(_SYMBOLS[pair], pair, start))
                position += 1
            elif char in _SYMBOLS:
                tokens.append(Token(_SYMBOLS[char], char, start))
            else:
                raise LexError(f"Unexpected character {char!r}", start)

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens
