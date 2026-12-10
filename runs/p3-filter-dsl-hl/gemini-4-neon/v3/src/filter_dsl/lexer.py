from __future__ import annotations

from dataclasses import dataclass
from enum import Enum

from filter_dsl.ast_nodes import ScalarValue
from filter_dsl.errors import FilterSyntaxError


class TokenKind(Enum):
    """Kind of lexical token in the query filter DSL."""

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
    NEQ = "NEQ"
    LT = "LT"
    LTE = "LTE"
    GT = "GT"
    GTE = "GTE"
    EOF = "EOF"


@dataclass(frozen=True, slots=True)
class Token:
    """Single lexical token with its parsed value and 0-based source offset."""

    kind: TokenKind
    value: ScalarValue
    offset: int


_ASCII_WHITESPACE: frozenset[str] = frozenset((" ", "\t", "\n", "\r"))
_ASCII_DIGITS: frozenset[str] = frozenset("0123456789")
_ASCII_IDENT_START: frozenset[str] = frozenset(
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_"
)
_ASCII_IDENT_CONT: frozenset[str] = _ASCII_IDENT_START | _ASCII_DIGITS

_SINGLE_CHAR_TOKENS: dict[str, TokenKind] = {
    "(": TokenKind.LPAREN,
    ")": TokenKind.RPAREN,
    "[": TokenKind.LBRACKET,
    "]": TokenKind.RBRACKET,
    ",": TokenKind.COMMA,
    ".": TokenKind.DOT,
}

_KEYWORDS: dict[str, TokenKind] = {
    "and": TokenKind.AND,
    "or": TokenKind.OR,
    "not": TokenKind.NOT,
    "in": TokenKind.IN,
    "contains": TokenKind.CONTAINS,
}

_ESCAPE_MAP: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


def _read_identifier(source: str, start: int) -> tuple[Token, int]:
    end = start + 1
    length = len(source)
    while end < length and source[end] in _ASCII_IDENT_CONT:
        end += 1

    lexeme = source[start:end]
    lowered = lexeme.lower()

    if lowered == "true":
        return Token(TokenKind.BOOL, True, start), end

    if lowered == "false":
        return Token(TokenKind.BOOL, False, start), end

    if lowered == "null":
        return Token(TokenKind.NULL, None, start), end

    keyword_kind = _KEYWORDS.get(lowered)
    if keyword_kind is not None:
        return Token(keyword_kind, lexeme, start), end

    return Token(TokenKind.IDENT, lexeme, start), end


def _read_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    pos = start + 1
    length = len(source)
    chars: list[str] = []

    while pos < length:
        ch = source[pos]

        if ch == quote:
            return Token(TokenKind.STRING, "".join(chars), start), pos + 1

        if ch == "\\":
            if pos + 1 >= length:
                raise FilterSyntaxError("Unterminated string literal", start)

            escaped = source[pos + 1]
            replacement = _ESCAPE_MAP.get(escaped)
            if replacement is None:
                raise FilterSyntaxError(f"Invalid escape sequence '\\{escaped}'", pos)

            chars.append(replacement)
            pos += 2
            continue

        chars.append(ch)
        pos += 1

    raise FilterSyntaxError("Unterminated string literal", start)


def _read_number(source: str, start: int) -> tuple[Token, int]:
    pos = start
    length = len(source)

    if source[pos] == "-":
        pos += 1
        if pos >= length or source[pos] not in _ASCII_DIGITS:
            raise FilterSyntaxError("Expected digit after '-'", start)

    while pos < length and source[pos] in _ASCII_DIGITS:
        pos += 1

    if pos < length and source[pos] == ".":
        dot_offset = pos
        pos += 1
        if pos >= length or source[pos] not in _ASCII_DIGITS:
            raise FilterSyntaxError("Expected digit after decimal point", dot_offset)

        while pos < length and source[pos] in _ASCII_DIGITS:
            pos += 1

        return Token(TokenKind.FLOAT, float(source[start:pos]), start), pos

    return Token(TokenKind.INT, int(source[start:pos]), start), pos


def tokenize(source: str) -> list[Token]:
    """Tokenize a query filter DSL expression into a list of tokens ending with EOF."""
    tokens: list[Token] = []
    pos = 0
    length = len(source)

    while pos < length:
        ch = source[pos]

        if ch in _ASCII_WHITESPACE:
            pos += 1
            continue

        if ch in _ASCII_IDENT_START:
            token, pos = _read_identifier(source, pos)
            tokens.append(token)
            continue

        if ch in ('"', "'"):
            token, pos = _read_string(source, pos)
            tokens.append(token)
            continue

        if ch in _ASCII_DIGITS or ch == "-":
            token, pos = _read_number(source, pos)
            tokens.append(token)
            continue

        single_kind = _SINGLE_CHAR_TOKENS.get(ch)
        if single_kind is not None:
            tokens.append(Token(single_kind, ch, pos))
            pos += 1
            continue

        if ch == "=":
            if pos + 1 < length and source[pos + 1] == "=":
                tokens.append(Token(TokenKind.EQ, "==", pos))
                pos += 2
                continue
            raise FilterSyntaxError("Unexpected '='; expected '=='", pos)

        if ch == "!":
            if pos + 1 < length and source[pos + 1] == "=":
                tokens.append(Token(TokenKind.NEQ, "!=", pos))
                pos += 2
                continue
            raise FilterSyntaxError("Unexpected '!'; expected '!='", pos)

        if ch == "<":
            if pos + 1 < length and source[pos + 1] == "=":
                tokens.append(Token(TokenKind.LTE, "<=", pos))
                pos += 2
                continue
            tokens.append(Token(TokenKind.LT, "<", pos))
            pos += 1
            continue

        if ch == ">":
            if pos + 1 < length and source[pos + 1] == "=":
                tokens.append(Token(TokenKind.GTE, ">=", pos))
                pos += 2
                continue
            tokens.append(Token(TokenKind.GT, ">", pos))
            pos += 1
            continue

        raise FilterSyntaxError(f"Unexpected character {ch!r}", pos)

    tokens.append(Token(TokenKind.EOF, None, length))
    return tokens
