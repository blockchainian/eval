from __future__ import annotations

from dataclasses import dataclass
from enum import Enum

from filter_dsl.errors import FilterSyntaxError
from filter_dsl.nodes import ScalarValue


class TokenType(Enum):
    IDENT = "IDENT"
    STRING = "STRING"
    INT = "INT"
    FLOAT = "FLOAT"
    BOOL = "BOOL"
    NULL = "NULL"
    AND = "AND"
    OR = "OR"
    NOT = "NOT"
    IN = "IN"
    CONTAINS = "CONTAINS"
    LPAREN = "LPAREN"
    RPAREN = "RPAREN"
    LBRACKET = "LBRACKET"
    RBRACKET = "RBRACKET"
    COMMA = "COMMA"
    DOT = "DOT"
    EQ = "EQ"
    NE = "NE"
    LT = "LT"
    LE = "LE"
    GT = "GT"
    GE = "GE"
    EOF = "EOF"


@dataclass(frozen=True, slots=True)
class Token:
    kind: TokenType
    value: ScalarValue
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

_KEYWORDS: dict[str, tuple[TokenType, ScalarValue]] = {
    "and": (TokenType.AND, "and"),
    "or": (TokenType.OR, "or"),
    "not": (TokenType.NOT, "not"),
    "in": (TokenType.IN, "in"),
    "contains": (TokenType.CONTAINS, "contains"),
    "true": (TokenType.BOOL, True),
    "false": (TokenType.BOOL, False),
    "null": (TokenType.NULL, None),
}

_ESCAPE_MAP: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


def _is_ident_start(ch: str) -> bool:
    return ("a" <= ch <= "z") or ("A" <= ch <= "Z") or ch == "_"


def _is_ident_part(ch: str) -> bool:
    return _is_ident_start(ch) or ("0" <= ch <= "9")


def _is_ascii_digit(ch: str) -> bool:
    return "0" <= ch <= "9"


def _read_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    length = len(source)
    index = start + 1
    chars: list[str] = []

    while index < length:
        ch = source[index]
        if ch == quote:
            return Token(TokenType.STRING, "".join(chars), start), index + 1

        if ch == "\\":
            escape_pos = index
            index += 1
            if index >= length:
                raise FilterSyntaxError("Unterminated string literal", start)

            escaped = _ESCAPE_MAP.get(source[index])
            if escaped is None:
                raise FilterSyntaxError(
                    f"Invalid escape sequence '\\{source[index]}'",
                    escape_pos,
                )

            chars.append(escaped)
            index += 1
            continue

        chars.append(ch)
        index += 1

    raise FilterSyntaxError("Unterminated string literal", start)


def _read_number(source: str, start: int) -> tuple[Token, int]:
    length = len(source)
    index = start

    if source[index] == "-":
        index += 1
        if index >= length or not _is_ascii_digit(source[index]):
            raise FilterSyntaxError("Expected digit after '-'", start)

    while index < length and _is_ascii_digit(source[index]):
        index += 1

    if index < length and source[index] == ".":
        dot_pos = index
        index += 1
        if index >= length or not _is_ascii_digit(source[index]):
            raise FilterSyntaxError("Trailing decimal point in numeric literal", dot_pos)

        while index < length and _is_ascii_digit(source[index]):
            index += 1

        return Token(TokenType.FLOAT, float(source[start:index]), start), index

    return Token(TokenType.INT, int(source[start:index]), start), index


def _read_identifier(source: str, start: int) -> tuple[Token, int]:
    length = len(source)
    index = start + 1

    while index < length and _is_ident_part(source[index]):
        index += 1

    lexeme = source[start:index]
    keyword = _KEYWORDS.get(lexeme.lower())
    if keyword is not None:
        return Token(keyword[0], keyword[1], start), index

    return Token(TokenType.IDENT, lexeme, start), index


def tokenize(source: str) -> list[Token]:
    tokens: list[Token] = []
    length = len(source)
    index = 0

    while index < length:
        ch = source[index]

        if ch in _WHITESPACE:
            index += 1
            continue

        single_kind = _SINGLE_CHAR_TOKENS.get(ch)
        if single_kind is not None:
            tokens.append(Token(single_kind, ch, index))
            index += 1
            continue

        if ch == "=":
            if index + 1 < length and source[index + 1] == "=":
                tokens.append(Token(TokenType.EQ, "==", index))
                index += 2
                continue
            raise FilterSyntaxError("Unexpected '='; did you mean '=='?", index)

        if ch == "!":
            if index + 1 < length and source[index + 1] == "=":
                tokens.append(Token(TokenType.NE, "!=", index))
                index += 2
                continue
            raise FilterSyntaxError("Unexpected '!'; did you mean '!='?", index)

        if ch == "<":
            if index + 1 < length and source[index + 1] == "=":
                tokens.append(Token(TokenType.LE, "<=", index))
                index += 2
                continue
            tokens.append(Token(TokenType.LT, "<", index))
            index += 1
            continue

        if ch == ">":
            if index + 1 < length and source[index + 1] == "=":
                tokens.append(Token(TokenType.GE, ">=", index))
                index += 2
                continue
            tokens.append(Token(TokenType.GT, ">", index))
            index += 1
            continue

        if ch in ('"', "'"):
            token, index = _read_string(source, index)
            tokens.append(token)
            continue

        if ch == "-" or _is_ascii_digit(ch):
            token, index = _read_number(source, index)
            tokens.append(token)
            continue

        if _is_ident_start(ch):
            token, index = _read_identifier(source, index)
            tokens.append(token)
            continue

        raise FilterSyntaxError(f"Unexpected character {ch!r}", index)

    tokens.append(Token(TokenType.EOF, None, length))
    return tokens
