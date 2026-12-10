"""Lexer for the query filter DSL."""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum, auto

from .errors import FilterSyntaxError


class TokenKind(Enum):
    """Lexical token kinds."""

    IDENT = auto()
    STRING = auto()
    INT = auto()
    FLOAT = auto()
    TRUE = auto()
    FALSE = auto()
    NULL = auto()
    AND = auto()
    OR = auto()
    NOT = auto()
    IN = auto()
    CONTAINS = auto()
    LPAREN = auto()
    RPAREN = auto()
    LBRACKET = auto()
    RBRACKET = auto()
    COMMA = auto()
    DOT = auto()
    EQ = auto()
    NE = auto()
    LT = auto()
    LE = auto()
    GT = auto()
    GE = auto()
    EOF = auto()


@dataclass(frozen=True, slots=True)
class Token:
    """Single lexical token with its 0-based start offset in the source string."""

    kind: TokenKind
    value: str | int | float | bool | None
    position: int


_WHITESPACE: frozenset[str] = frozenset((" ", "\t", "\n", "\r"))

_KEYWORDS: dict[str, tuple[TokenKind, str | bool | None]] = {
    "and": (TokenKind.AND, "AND"),
    "or": (TokenKind.OR, "OR"),
    "not": (TokenKind.NOT, "NOT"),
    "in": (TokenKind.IN, "IN"),
    "contains": (TokenKind.CONTAINS, "CONTAINS"),
    "true": (TokenKind.TRUE, True),
    "false": (TokenKind.FALSE, False),
    "null": (TokenKind.NULL, None),
}

_SINGLE_CHAR_TOKENS: dict[str, TokenKind] = {
    "(": TokenKind.LPAREN,
    ")": TokenKind.RPAREN,
    "[": TokenKind.LBRACKET,
    "]": TokenKind.RBRACKET,
    ",": TokenKind.COMMA,
    ".": TokenKind.DOT,
}

_STRING_ESCAPES: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


def scan_string(source: str, start: int) -> tuple[Token, int]:
    """Scan a single- or double-quoted string literal starting at ``start``."""
    quote = source[start]
    index = start + 1
    length = len(source)
    chars: list[str] = []

    while index < length:
        ch = source[index]

        if ch == quote:
            return Token(TokenKind.STRING, "".join(chars), start), index + 1

        if ch == "\\":
            if index + 1 >= length:
                raise FilterSyntaxError("Unterminated string literal", start)

            escaped = source[index + 1]
            if escaped not in _STRING_ESCAPES:
                raise FilterSyntaxError(
                    f"Invalid escape sequence '\\{escaped}'",
                    index,
                )

            chars.append(_STRING_ESCAPES[escaped])
            index += 2
            continue

        chars.append(ch)
        index += 1

    raise FilterSyntaxError("Unterminated string literal", start)


def scan_number(source: str, start: int) -> tuple[Token, int]:
    """Scan an integer or floating-point literal starting at ``start``."""
    index = start
    length = len(source)

    if source[index] == "-":
        index += 1
        if index >= length or not ("0" <= source[index] <= "9"):
            raise FilterSyntaxError("Unexpected character '-'", start)

    while index < length and "0" <= source[index] <= "9":
        index += 1

    if index < length and source[index] == ".":
        dot_pos = index
        index += 1

        if index >= length or not ("0" <= source[index] <= "9"):
            raise FilterSyntaxError(
                "Expected fractional digit after decimal point",
                dot_pos,
            )

        while index < length and "0" <= source[index] <= "9":
            index += 1

        return Token(TokenKind.FLOAT, float(source[start:index]), start), index

    return Token(TokenKind.INT, int(source[start:index]), start), index


def scan_word(source: str, start: int) -> tuple[Token, int]:
    """Scan an identifier or case-insensitive keyword starting at ``start``."""
    index = start + 1
    length = len(source)

    while index < length:
        ch = source[index]
        if ("A" <= ch <= "Z") or ("a" <= ch <= "z") or ("0" <= ch <= "9") or ch == "_":
            index += 1
        else:
            break

    lexeme = source[start:index]
    lowered = lexeme.lower()

    if lowered in _KEYWORDS:
        kind, value = _KEYWORDS[lowered]
        return Token(kind, value, start), index

    return Token(TokenKind.IDENT, lexeme, start), index


def tokenize(source: str) -> list[Token]:
    """Convert a filter expression string into a list of tokens ending with EOF."""
    tokens: list[Token] = []
    index = 0
    length = len(source)

    while index < length:
        ch = source[index]

        if ch in _WHITESPACE:
            index += 1
            continue

        if ch in _SINGLE_CHAR_TOKENS:
            tokens.append(Token(_SINGLE_CHAR_TOKENS[ch], ch, index))
            index += 1
            continue

        if ch == "=":
            if index + 1 < length and source[index + 1] == "=":
                tokens.append(Token(TokenKind.EQ, "==", index))
                index += 2
                continue

            raise FilterSyntaxError("Expected '==' after '='", index)

        if ch == "!":
            if index + 1 < length and source[index + 1] == "=":
                tokens.append(Token(TokenKind.NE, "!=", index))
                index += 2
                continue

            raise FilterSyntaxError("Expected '!=' after '!'", index)

        if ch == "<":
            if index + 1 < length and source[index + 1] == "=":
                tokens.append(Token(TokenKind.LE, "<=", index))
                index += 2
            else:
                tokens.append(Token(TokenKind.LT, "<", index))
                index += 1
            continue

        if ch == ">":
            if index + 1 < length and source[index + 1] == "=":
                tokens.append(Token(TokenKind.GE, ">=", index))
                index += 2
            else:
                tokens.append(Token(TokenKind.GT, ">", index))
                index += 1
            continue

        if ch == '"' or ch == "'":
            token, index = scan_string(source, index)
            tokens.append(token)
            continue

        if ch == "-" or ("0" <= ch <= "9"):
            token, index = scan_number(source, index)
            tokens.append(token)
            continue

        if ("A" <= ch <= "Z") or ("a" <= ch <= "z") or ch == "_":
            token, index = scan_word(source, index)
            tokens.append(token)
            continue

        raise FilterSyntaxError(f"Unexpected character {ch!r}", index)

    tokens.append(Token(TokenKind.EOF, None, length))
    return tokens
