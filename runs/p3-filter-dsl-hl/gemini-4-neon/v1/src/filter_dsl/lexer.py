"""Lexical scanner for the query filter DSL."""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum

from filter_dsl.ast import ScalarValue
from filter_dsl.errors import FilterSyntaxError


class TokenKind(Enum):
    """Token categories produced by the filter DSL lexer."""

    LPAREN = "("
    RPAREN = ")"
    LBRACKET = "["
    RBRACKET = "]"
    COMMA = ","
    DOT = "."

    EQ = "=="
    NE = "!="
    LE = "<="
    GE = ">="
    LT = "<"
    GT = ">"

    AND = "AND"
    OR = "OR"
    NOT = "NOT"
    IN = "IN"
    CONTAINS = "CONTAINS"
    TRUE = "true"
    FALSE = "false"
    NULL = "null"

    IDENT = "IDENT"
    STRING = "STRING"
    INT = "INT"
    FLOAT = "FLOAT"
    EOF = "EOF"


@dataclass(frozen=True, slots=True)
class Token:
    """A single lexical token with its 0-based offset in the source string."""

    kind: TokenKind
    lexeme: str
    offset: int
    literal: ScalarValue = None


_ASCII_WHITESPACE: frozenset[str] = frozenset({" ", "\t", "\n", "\r"})

_SINGLE_CHAR_TOKENS: dict[str, TokenKind] = {
    "(": TokenKind.LPAREN,
    ")": TokenKind.RPAREN,
    "[": TokenKind.LBRACKET,
    "]": TokenKind.RBRACKET,
    ",": TokenKind.COMMA,
    ".": TokenKind.DOT,
}

_KEYWORD_TOKENS: dict[str, tuple[TokenKind, ScalarValue]] = {
    "and": (TokenKind.AND, None),
    "or": (TokenKind.OR, None),
    "not": (TokenKind.NOT, None),
    "in": (TokenKind.IN, None),
    "contains": (TokenKind.CONTAINS, None),
    "true": (TokenKind.TRUE, True),
    "false": (TokenKind.FALSE, False),
    "null": (TokenKind.NULL, None),
}

_STRING_ESCAPES: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


def _is_ascii_digit(ch: str) -> bool:
    return "0" <= ch <= "9"


def _is_ident_start(ch: str) -> bool:
    return ("a" <= ch <= "z") or ("A" <= ch <= "Z") or ch == "_"


def _is_ident_continue(ch: str) -> bool:
    return _is_ident_start(ch) or _is_ascii_digit(ch)


def _scan_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    length = len(source)
    pos = start + 1
    chars: list[str] = []

    while pos < length:
        ch = source[pos]
        if ch == quote:
            lexeme = source[start : pos + 1]
            return Token(TokenKind.STRING, lexeme, start, "".join(chars)), pos + 1

        if ch == "\\":
            if pos + 1 >= length:
                raise FilterSyntaxError("Unterminated string literal", start)

            escape_char = source[pos + 1]
            decoded = _STRING_ESCAPES.get(escape_char)
            if decoded is None:
                raise FilterSyntaxError(
                    f"Invalid escape sequence '\\{escape_char}'",
                    pos,
                )

            chars.append(decoded)
            pos += 2
            continue

        chars.append(ch)
        pos += 1

    raise FilterSyntaxError("Unterminated string literal", start)


def _scan_number(source: str, start: int) -> tuple[Token, int]:
    length = len(source)
    pos = start

    if source[pos] == "-":
        pos += 1
        if pos >= length or not _is_ascii_digit(source[pos]):
            raise FilterSyntaxError("Expected digit after '-'", start)

    while pos < length and _is_ascii_digit(source[pos]):
        pos += 1

    if pos < length and source[pos] == ".":
        dot_offset = pos
        pos += 1
        if pos >= length or not _is_ascii_digit(source[pos]):
            raise FilterSyntaxError("Expected digit after decimal point", dot_offset)

        while pos < length and _is_ascii_digit(source[pos]):
            pos += 1

        lexeme = source[start:pos]
        return Token(TokenKind.FLOAT, lexeme, start, float(lexeme)), pos

    lexeme = source[start:pos]
    return Token(TokenKind.INT, lexeme, start, int(lexeme)), pos


def _scan_identifier_or_keyword(source: str, start: int) -> tuple[Token, int]:
    length = len(source)
    pos = start + 1

    while pos < length and _is_ident_continue(source[pos]):
        pos += 1

    lexeme = source[start:pos]
    keyword_entry = _KEYWORD_TOKENS.get(lexeme.lower())
    if keyword_entry is not None:
        kind, literal = keyword_entry
        return Token(kind, lexeme, start, literal), pos

    return Token(TokenKind.IDENT, lexeme, start), pos


def tokenize(source: str) -> list[Token]:
    """Convert a filter expression string into a list of tokens ending with EOF."""
    tokens: list[Token] = []
    length = len(source)
    pos = 0

    while pos < length:
        ch = source[pos]

        if ch in _ASCII_WHITESPACE:
            pos += 1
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
                tokens.append(Token(TokenKind.NE, "!=", pos))
                pos += 2
                continue
            raise FilterSyntaxError("Unexpected '!'; expected '!='", pos)

        if ch == "<":
            if pos + 1 < length and source[pos + 1] == "=":
                tokens.append(Token(TokenKind.LE, "<=", pos))
                pos += 2
                continue
            tokens.append(Token(TokenKind.LT, "<", pos))
            pos += 1
            continue

        if ch == ">":
            if pos + 1 < length and source[pos + 1] == "=":
                tokens.append(Token(TokenKind.GE, ">=", pos))
                pos += 2
                continue
            tokens.append(Token(TokenKind.GT, ">", pos))
            pos += 1
            continue

        if ch in ('"', "'"):
            token, pos = _scan_string(source, pos)
            tokens.append(token)
            continue

        if ch == "-" or _is_ascii_digit(ch):
            token, pos = _scan_number(source, pos)
            tokens.append(token)
            continue

        if _is_ident_start(ch):
            token, pos = _scan_identifier_or_keyword(source, pos)
            tokens.append(token)
            continue

        raise FilterSyntaxError(f"Unexpected character {ch!r}", pos)

    tokens.append(Token(TokenKind.EOF, "", length))
    return tokens
