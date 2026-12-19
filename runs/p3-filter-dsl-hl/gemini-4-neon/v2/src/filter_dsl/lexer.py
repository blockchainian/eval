"""Lexical analyzer for the filter DSL."""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum, auto

from .ast_nodes import Scalar
from .errors import FilterSyntaxError

_ASCII_WHITESPACE: frozenset[str] = frozenset({" ", "\t", "\n", "\r"})

_ESCAPE_SEQUENCES: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


class TokenKind(Enum):
    """Distinct lexical token categories."""

    IDENT = auto()
    STRING = auto()
    INT = auto()
    FLOAT = auto()
    BOOL = auto()
    NULL = auto()
    AND = auto()
    OR = auto()
    NOT = auto()
    IN = auto()
    CONTAINS = auto()
    EQ = auto()
    NE = auto()
    LT = auto()
    LE = auto()
    GT = auto()
    GE = auto()
    LPAREN = auto()
    RPAREN = auto()
    LBRACKET = auto()
    RBRACKET = auto()
    COMMA = auto()
    DOT = auto()
    EOF = auto()


_SINGLE_CHAR_TOKENS: dict[str, TokenKind] = {
    "(": TokenKind.LPAREN,
    ")": TokenKind.RPAREN,
    "[": TokenKind.LBRACKET,
    "]": TokenKind.RBRACKET,
    ",": TokenKind.COMMA,
    ".": TokenKind.DOT,
}

_KEYWORDS: dict[str, tuple[TokenKind, Scalar]] = {
    "and": (TokenKind.AND, "AND"),
    "or": (TokenKind.OR, "OR"),
    "not": (TokenKind.NOT, "NOT"),
    "in": (TokenKind.IN, "in"),
    "contains": (TokenKind.CONTAINS, "contains"),
    "true": (TokenKind.BOOL, True),
    "false": (TokenKind.BOOL, False),
    "null": (TokenKind.NULL, None),
}


@dataclass(frozen=True, slots=True)
class Token:
    """A single lexical token with its 0-based starting offset."""

    kind: TokenKind
    value: Scalar
    position: int


def _is_ascii_digit(ch: str) -> bool:
    return "0" <= ch <= "9"


def _is_ident_start(ch: str) -> bool:
    return ("A" <= ch <= "Z") or ("a" <= ch <= "z") or ch == "_"


def _is_ident_part(ch: str) -> bool:
    return _is_ident_start(ch) or _is_ascii_digit(ch)


def _scan_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    pos = start + 1
    length = len(source)
    chars: list[str] = []

    while pos < length:
        ch = source[pos]

        if ch == quote:
            return Token(TokenKind.STRING, "".join(chars), start), pos + 1

        if ch == "\\":
            escape_pos = pos
            pos += 1

            if pos >= length:
                raise FilterSyntaxError("Unterminated string literal", start)

            escaped = source[pos]
            replacement = _ESCAPE_SEQUENCES.get(escaped)

            if replacement is None:
                raise FilterSyntaxError(
                    f"Invalid escape sequence '\\{escaped}'",
                    escape_pos,
                )

            chars.append(replacement)
            pos += 1
            continue

        chars.append(ch)
        pos += 1

    raise FilterSyntaxError("Unterminated string literal", start)


def _scan_number(source: str, start: int) -> tuple[Token, int]:
    pos = start
    length = len(source)

    if source[pos] == "-":
        pos += 1

        if pos >= length or not _is_ascii_digit(source[pos]):
            raise FilterSyntaxError("Expected digit after '-'", start)

    while pos < length and _is_ascii_digit(source[pos]):
        pos += 1

    if pos < length and source[pos] == ".":
        dot_pos = pos
        pos += 1

        if pos >= length or not _is_ascii_digit(source[pos]):
            raise FilterSyntaxError("Expected digit after decimal point", dot_pos)

        while pos < length and _is_ascii_digit(source[pos]):
            pos += 1

        return Token(TokenKind.FLOAT, float(source[start:pos]), start), pos

    return Token(TokenKind.INT, int(source[start:pos]), start), pos


def _scan_identifier(source: str, start: int) -> tuple[Token, int]:
    pos = start + 1
    length = len(source)

    while pos < length and _is_ident_part(source[pos]):
        pos += 1

    lexeme = source[start:pos]
    keyword = _KEYWORDS.get(lexeme.lower())

    if keyword is not None:
        kind, value = keyword
        return Token(kind, value, start), pos

    return Token(TokenKind.IDENT, lexeme, start), pos


def tokenize(source: str) -> list[Token]:
    """Tokenize a filter DSL expression into a list of tokens ending with EOF."""
    tokens: list[Token] = []
    pos = 0
    length = len(source)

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
            raise FilterSyntaxError("Unexpected character '='", pos)

        if ch == "!":
            if pos + 1 < length and source[pos + 1] == "=":
                tokens.append(Token(TokenKind.NE, "!=", pos))
                pos += 2
                continue
            raise FilterSyntaxError("Unexpected character '!'", pos)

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

        if ch in ("'", '"'):
            token, pos = _scan_string(source, pos)
            tokens.append(token)
            continue

        if ch == "-" or _is_ascii_digit(ch):
            token, pos = _scan_number(source, pos)
            tokens.append(token)
            continue

        if _is_ident_start(ch):
            token, pos = _scan_identifier(source, pos)
            tokens.append(token)
            continue

        raise FilterSyntaxError(f"Unexpected character {ch!r}", pos)

    tokens.append(Token(TokenKind.EOF, None, length))
    return tokens
