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


def _identifier_start(char: str) -> bool:
    return char == "_" or "a" <= char <= "z" or "A" <= char <= "Z"


def _digit(char: str) -> bool:
    return "0" <= char <= "9"


def _read_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    chars: list[str] = []
    index = start + 1

    while index < len(source):
        char = source[index]
        if char == quote:
            return Token(TokenType.STRING, "".join(chars), start), index + 1

        if char == "\\":
            if index + 1 == len(source):
                break

            escaped = source[index + 1]
            if escaped not in _ESCAPES:
                raise LexError(f"Invalid escape \\{escaped}", index)

            char = _ESCAPES[escaped]
            index += 1

        chars.append(char)
        index += 1

    raise LexError("Unterminated string", start)


def _read_number(source: str, start: int) -> tuple[Token, int]:
    index = start + (source[start] == "-")
    if index == len(source) or not _digit(source[index]):
        raise LexError("Expected a digit after '-'", start)

    while index < len(source) and _digit(source[index]):
        index += 1

    if index < len(source) and source[index] == ".":
        dot = index
        index += 1
        if index == len(source) or not _digit(source[index]):
            raise LexError("Expected a digit after '.'", dot)

        while index < len(source) and _digit(source[index]):
            index += 1

    return Token(TokenType.NUMBER, source[start:index], start), index


def _read_identifier(source: str, start: int) -> tuple[Token, int]:
    index = start + 1
    while index < len(source):
        char = source[index]
        if not (_identifier_start(char) or _digit(char)):
            break

        index += 1

    value = source[start:index]
    keyword = value.lower()
    kind = _KEYWORDS.get(keyword, TokenType.IDENT)

    if kind in (TokenType.BOOL, TokenType.NULL):
        value = keyword

    return Token(kind, value, start), index


def tokenize(source: str) -> list[Token]:
    tokens: list[Token] = []
    index = 0

    while index < len(source):
        start = index
        char = source[index]

        if char in " \t\n\r":
            index += 1
            continue

        if _identifier_start(char):
            token, index = _read_identifier(source, start)
        elif char in "\"'":
            token, index = _read_string(source, start)
        elif _digit(char) or char == "-":
            token, index = _read_number(source, start)
        else:
            symbol = source[index:index + 2]
            if len(symbol) != 2 or symbol not in _SYMBOLS:
                symbol = char

            kind = _SYMBOLS.get(symbol)
            if kind is None:
                raise LexError(f"Unexpected character {char!r}", start)

            token = Token(kind, symbol, start)
            index += len(symbol)

        tokens.append(token)

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens
