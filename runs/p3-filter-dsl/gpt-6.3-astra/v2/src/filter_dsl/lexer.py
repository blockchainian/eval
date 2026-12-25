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
    content: list[str] = []
    index = start + 1
    while index < len(source):
        char = source[index]
        if char == quote:
            return "".join(content), index + 1
        if char == "\\":
            if index + 1 == len(source) or source[index + 1] not in _ESCAPES:
                raise LexError("Invalid escape sequence", index)
            index += 1
            char = _ESCAPES[source[index]]
        content.append(char)
        index += 1
    raise LexError("Unterminated string", start)


def _read_number(source: str, start: int) -> int:
    index = start
    if source[index] == "-":
        index += 1
        if index == len(source) or source[index] not in digits:
            raise LexError("Expected a digit after '-'", start)

    while index < len(source) and source[index] in digits:
        index += 1
    if index < len(source) and source[index] == ".":
        if index + 1 == len(source) or source[index + 1] not in digits:
            raise LexError("Expected a digit after '.'", index)
        index += 1
        while index < len(source) and source[index] in digits:
            index += 1
    return index


def tokenize(source: str) -> list[Token]:
    tokens: list[Token] = []
    index = 0
    while index < len(source):
        start = index
        char = source[index]
        if char in " \t\n\r":
            index += 1
            continue

        if char in _IDENT_START:
            index += 1
            while index < len(source) and source[index] in _IDENT_CHARS:
                index += 1
            text = source[start:index]
            keyword = text.lower()
            kind = _KEYWORDS.get(keyword, TokenType.IDENT)
            if kind in (TokenType.BOOL, TokenType.NULL):
                text = keyword
        elif char in "\"'":
            kind = TokenType.STRING
            text, index = _read_string(source, start)
        elif char == "-" or char in digits:
            kind = TokenType.NUMBER
            index = _read_number(source, start)
            text = source[start:index]
        else:
            pair = source[index:index + 2]
            text = pair if pair in _SYMBOLS else char
            if text not in _SYMBOLS:
                raise LexError(f"Unexpected character {char!r}", index)
            kind = _SYMBOLS[text]
            index += len(text)

        tokens.append(Token(kind, text, start))

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens
