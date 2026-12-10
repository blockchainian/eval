from __future__ import annotations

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


_WHITESPACE = frozenset((" ", "\t", "\n", "\r"))

_SINGLE_CHAR_TOKENS: dict[str, TokenType] = {
    "(": TokenType.LPAREN,
    ")": TokenType.RPAREN,
    "[": TokenType.LBRACKET,
    "]": TokenType.RBRACKET,
    ",": TokenType.COMMA,
    ".": TokenType.DOT,
}

_KEYWORDS: dict[str, tuple[TokenType, str | None]] = {
    "and": (TokenType.AND, None),
    "or": (TokenType.OR, None),
    "not": (TokenType.NOT, None),
    "in": (TokenType.IN, None),
    "contains": (TokenType.CONTAINS, None),
    "true": (TokenType.BOOL, "true"),
    "false": (TokenType.BOOL, "false"),
    "null": (TokenType.NULL, "null"),
}

_ESCAPE_MAP: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


def _is_ascii_letter(ch: str) -> bool:
    return ("a" <= ch <= "z") or ("A" <= ch <= "Z")


def _is_ascii_digit(ch: str) -> bool:
    return "0" <= ch <= "9"


def _is_ident_start(ch: str) -> bool:
    return _is_ascii_letter(ch) or ch == "_"


def _is_ident_part(ch: str) -> bool:
    return _is_ascii_letter(ch) or _is_ascii_digit(ch) or ch == "_"


def _scan_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    length = len(source)
    i = start + 1
    chars: list[str] = []

    while i < length:
        ch = source[i]
        if ch == quote:
            return Token(TokenType.STRING, "".join(chars), start), i + 1
        if ch == "\\":
            if i + 1 >= length:
                raise LexError("Unterminated string literal", start)
            escaped = source[i + 1]
            if escaped not in _ESCAPE_MAP:
                raise LexError(f"Invalid escape sequence '\\{escaped}'", i)
            chars.append(_ESCAPE_MAP[escaped])
            i += 2
            continue
        chars.append(ch)
        i += 1

    raise LexError("Unterminated string literal", start)


def _scan_number(source: str, start: int) -> tuple[Token, int]:
    length = len(source)
    i = start
    if source[i] == "-":
        i += 1
        if i >= length or not _is_ascii_digit(source[i]):
            raise LexError("Unexpected character '-'", start)

    while i < length and _is_ascii_digit(source[i]):
        i += 1

    if i < length and source[i] == ".":
        dot_pos = i
        i += 1
        if i >= length or not _is_ascii_digit(source[i]):
            raise LexError("Expected digit after decimal point", dot_pos)
        while i < length and _is_ascii_digit(source[i]):
            i += 1

    return Token(TokenType.NUMBER, source[start:i], start), i


def _scan_identifier(source: str, start: int) -> tuple[Token, int]:
    length = len(source)
    i = start + 1
    while i < length and _is_ident_part(source[i]):
        i += 1

    lexeme = source[start:i]
    keyword = _KEYWORDS.get(lexeme.lower())
    if keyword is not None:
        token_type, normalized = keyword
        value = normalized if normalized is not None else lexeme
        return Token(token_type, value, start), i
    return Token(TokenType.IDENT, lexeme, start), i


def tokenize(source: str) -> list[Token]:
    tokens: list[Token] = []
    length = len(source)
    i = 0

    while i < length:
        ch = source[i]

        if ch in _WHITESPACE:
            i += 1
            continue

        single_type = _SINGLE_CHAR_TOKENS.get(ch)
        if single_type is not None:
            tokens.append(Token(single_type, ch, i))
            i += 1
            continue

        if ch == "=":
            if i + 1 < length and source[i + 1] == "=":
                tokens.append(Token(TokenType.EQ, "==", i))
                i += 2
                continue
            raise LexError("Unexpected character '='", i)

        if ch == "!":
            if i + 1 < length and source[i + 1] == "=":
                tokens.append(Token(TokenType.NEQ, "!=", i))
                i += 2
                continue
            raise LexError("Unexpected character '!'", i)

        if ch == "<":
            if i + 1 < length and source[i + 1] == "=":
                tokens.append(Token(TokenType.LTE, "<=", i))
                i += 2
                continue
            tokens.append(Token(TokenType.LT, "<", i))
            i += 1
            continue

        if ch == ">":
            if i + 1 < length and source[i + 1] == "=":
                tokens.append(Token(TokenType.GTE, ">=", i))
                i += 2
                continue
            tokens.append(Token(TokenType.GT, ">", i))
            i += 1
            continue

        if ch in ('"', "'"):
            token, i = _scan_string(source, i)
            tokens.append(token)
            continue

        if ch == "-" or _is_ascii_digit(ch):
            token, i = _scan_number(source, i)
            tokens.append(token)
            continue

        if _is_ident_start(ch):
            token, i = _scan_identifier(source, i)
            tokens.append(token)
            continue

        raise LexError(f"Unexpected character {ch!r}", i)

    tokens.append(Token(TokenType.EOF, "", length))
    return tokens
