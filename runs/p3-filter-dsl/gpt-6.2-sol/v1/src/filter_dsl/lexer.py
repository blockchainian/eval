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
            escape = _ESCAPES.get(source[position + 1 : position + 2])
            if escape is None:
                raise LexError("Invalid string escape", position)
            characters.append(escape)
            position += 2
        else:
            characters.append(character)
            position += 1

    raise LexError("Unterminated string", start)


def _scan_number(source: str, start: int) -> int:
    position = start
    if source[start] == "-":
        position += 1
    if position == len(source) or source[position] not in digits:
        raise LexError("Expected a digit after '-'", start)

    while position < len(source) and source[position] in digits:
        position += 1

    if position < len(source) and source[position] == ".":
        dot = position
        position += 1
        while position < len(source) and source[position] in digits:
            position += 1
        if position == dot + 1:
            raise LexError("Expected a digit after the decimal point", dot)

    return position


def tokenize(source: str) -> list[Token]:
    tokens: list[Token] = []
    position = 0
    while position < len(source):
        start = position
        character = source[start]
        if character in " \t\n\r":
            position += 1
            continue

        if character in _IDENT_START:
            position += 1
            while position < len(source) and source[position] in _IDENT_CONTINUE:
                position += 1
            value = source[start:position]
            token_type = _KEYWORDS.get(value.lower(), TokenType.IDENT)
            if token_type in (TokenType.BOOL, TokenType.NULL):
                value = value.lower()
            token = Token(token_type, value, start)
        elif character in ("'", '"'):
            token, position = _scan_string(source, start)
        elif character == "-" or character in digits:
            position = _scan_number(source, start)
            token = Token(TokenType.NUMBER, source[start:position], start)
        else:
            symbol = source[start : start + 2]
            if symbol not in _SYMBOLS:
                symbol = character
            symbol_type = _SYMBOLS.get(symbol)
            if symbol_type is None:
                raise LexError(f"Unexpected character {character!r}", start)
            position += len(symbol)
            token = Token(symbol_type, symbol, start)

        tokens.append(token)

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens
