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


_IDENT_START = frozenset(ascii_letters + "_")
_IDENT_CONTINUE = _IDENT_START.union(digits)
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
    position = start + 1
    characters: list[str] = []
    while position < len(source):
        character = source[position]
        if character == quote:
            return Token(TokenType.STRING, "".join(characters), start), position + 1
        if character == "\\":
            escape = source[position + 1:position + 2]
            if not escape:
                raise LexError("Unterminated string", start)
            if escape not in _ESCAPES:
                raise LexError(f"Invalid escape sequence: \\{escape}", position)
            character = _ESCAPES[escape]
            position += 1
        characters.append(character)
        position += 1

    raise LexError("Unterminated string", start)


def _scan_digits(source: str, position: int) -> int:
    while position < len(source) and source[position] in digits:
        position += 1
    return position


def _scan_number(source: str, start: int) -> int:
    first_digit = start + int(source[start] == "-")
    position = _scan_digits(source, first_digit)
    if position == first_digit:
        raise LexError("Expected a digit after '-'", start)

    if position < len(source) and source[position] == ".":
        dot = position
        position = _scan_digits(source, dot + 1)
        if position == dot + 1:
            raise LexError("Expected a digit after '.'", dot)

    return position


def tokenize(source: str) -> list[Token]:
    tokens: list[Token] = []
    position = 0
    while position < len(source):
        start = position
        character = source[start]
        position += 1
        if character in " \t\n\r":
            continue

        if character in _IDENT_START:
            while position < len(source) and source[position] in _IDENT_CONTINUE:
                position += 1
            value = source[start:position]
            keyword = value.lower()
            kind = _KEYWORDS.get(keyword, TokenType.IDENT)
            if kind in (TokenType.BOOL, TokenType.NULL):
                value = keyword
        elif character in ("'", '"'):
            token, position = _scan_string(source, start)
            tokens.append(token)
            continue
        elif character in digits or character == "-":
            position = _scan_number(source, start)
            kind, value = TokenType.NUMBER, source[start:position]
        else:
            pair = source[start:start + 2]
            if len(pair) == 2 and pair in _SYMBOLS:
                position += 1
                value = pair
            else:
                value = character
            if value not in _SYMBOLS:
                raise LexError(f"Unexpected character: {character!r}", start)
            kind = _SYMBOLS[value]

        tokens.append(Token(kind, value, start))

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens
