"""Lexical scanner for the query filter DSL."""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum

from .ast_nodes import ScalarLiteral
from .errors import FilterSyntaxError


class TokenKind(Enum):
    """Token categories produced by the filter DSL lexer."""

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
    LPAREN = "("
    RPAREN = ")"
    LBRACKET = "["
    RBRACKET = "]"
    COMMA = ","
    DOT = "."
    EQ = "=="
    NE = "!="
    LT = "<"
    LE = "<="
    GT = ">"
    GE = ">="
    EOF = "EOF"


@dataclass(frozen=True, slots=True)
class Token:
    """Single lexical token with its 0-based start offset in the input string."""

    kind: TokenKind
    lexeme: str
    offset: int
    value: ScalarLiteral = None


_ASCII_WHITESPACE = frozenset((" ", "\t", "\n", "\r"))

_ESCAPE_MAP: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}

_KEYWORDS: dict[str, tuple[TokenKind, ScalarLiteral]] = {
    "and": (TokenKind.AND, None),
    "or": (TokenKind.OR, None),
    "not": (TokenKind.NOT, None),
    "in": (TokenKind.IN, None),
    "contains": (TokenKind.CONTAINS, None),
    "true": (TokenKind.BOOL, True),
    "false": (TokenKind.BOOL, False),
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


def _is_ascii_ident_start(ch: str) -> bool:
    return ("A" <= ch <= "Z") or ("a" <= ch <= "z") or ch == "_"


def _is_ascii_ident_part(ch: str) -> bool:
    return _is_ascii_ident_start(ch) or ("0" <= ch <= "9")


def _is_ascii_digit(ch: str) -> bool:
    return "0" <= ch <= "9"


def _scan_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    length = len(source)
    index = start + 1
    chars: list[str] = []

    while index < length:
        ch = source[index]
        if ch == quote:
            lexeme = source[start : index + 1]
            return Token(TokenKind.STRING, lexeme, start, "".join(chars)), index + 1

        if ch == "\\":
            if index + 1 >= length:
                raise FilterSyntaxError("Unterminated string literal", start)
            escaped = source[index + 1]
            mapped = _ESCAPE_MAP.get(escaped)
            if mapped is None:
                raise FilterSyntaxError(f"Invalid escape sequence '\\{escaped}'", index)
            chars.append(mapped)
            index += 2
            continue

        chars.append(ch)
        index += 1

    raise FilterSyntaxError("Unterminated string literal", start)


def _scan_number(source: str, start: int) -> tuple[Token, int]:
    length = len(source)
    index = start

    if source[index] == "-":
        if index + 1 >= length or not _is_ascii_digit(source[index + 1]):
            raise FilterSyntaxError("Expected digit after '-'", start)
        index += 1

    while index < length and _is_ascii_digit(source[index]):
        index += 1

    if index < length and source[index] == ".":
        dot_offset = index
        index += 1
        if index >= length or not _is_ascii_digit(source[index]):
            raise FilterSyntaxError("Expected digit after decimal point", dot_offset)
        while index < length and _is_ascii_digit(source[index]):
            index += 1
        lexeme = source[start:index]
        return Token(TokenKind.FLOAT, lexeme, start, float(lexeme)), index

    lexeme = source[start:index]
    return Token(TokenKind.INT, lexeme, start, int(lexeme)), index


def _scan_identifier_or_keyword(source: str, start: int) -> tuple[Token, int]:
    length = len(source)
    index = start + 1

    while index < length and _is_ascii_ident_part(source[index]):
        index += 1

    lexeme = source[start:index]
    keyword = _KEYWORDS.get(lexeme.lower())
    if keyword is not None:
        kind, value = keyword
        return Token(kind, lexeme, start, value), index

    return Token(TokenKind.IDENT, lexeme, start), index


def tokenize(source: str) -> list[Token]:
    """Tokenize a filter DSL expression into a list of tokens ending with EOF."""
    if not isinstance(source, str):
        raise TypeError(f"Filter expression must be str, got {type(source).__name__}")

    tokens: list[Token] = []
    length = len(source)
    index = 0

    while index < length:
        ch = source[index]

        if ch in _ASCII_WHITESPACE:
            index += 1
            continue

        single_kind = _SINGLE_CHAR_TOKENS.get(ch)
        if single_kind is not None:
            tokens.append(Token(single_kind, ch, index))
            index += 1
            continue

        if ch == "=":
            if index + 1 < length and source[index + 1] == "=":
                tokens.append(Token(TokenKind.EQ, "==", index))
                index += 2
                continue
            raise FilterSyntaxError("Unexpected '='; did you mean '=='?", index)

        if ch == "!":
            if index + 1 < length and source[index + 1] == "=":
                tokens.append(Token(TokenKind.NE, "!=", index))
                index += 2
                continue
            raise FilterSyntaxError("Unexpected '!'; did you mean '!='?", index)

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

        if ch in ('"', "'"):
            token, index = _scan_string(source, index)
            tokens.append(token)
            continue

        if ch == "-" or _is_ascii_digit(ch):
            token, index = _scan_number(source, index)
            tokens.append(token)
            continue

        if _is_ascii_ident_start(ch):
            token, index = _scan_identifier_or_keyword(source, index)
            tokens.append(token)
            continue

        raise FilterSyntaxError(f"Unexpected character {ch!r}", index)

    tokens.append(Token(TokenKind.EOF, "", length))
    return tokens
