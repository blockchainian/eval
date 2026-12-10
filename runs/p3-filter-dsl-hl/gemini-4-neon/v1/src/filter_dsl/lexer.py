from __future__ import annotations

from dataclasses import dataclass
from enum import Enum, auto

from .ast import ScalarValue
from .errors import FilterSyntaxError


class TokenKind(Enum):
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
    kind: TokenKind
    value: ScalarValue
    position: int


_KEYWORDS: dict[str, tuple[TokenKind, ScalarValue]] = {
    "and": (TokenKind.AND, "and"),
    "or": (TokenKind.OR, "or"),
    "not": (TokenKind.NOT, "not"),
    "in": (TokenKind.IN, "in"),
    "contains": (TokenKind.CONTAINS, "contains"),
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

_ESCAPE_MAP: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


def _is_ascii_ident_start(ch: str) -> bool:
    return ("A" <= ch <= "Z") or ("a" <= ch <= "z") or ch == "_"


def _is_ascii_ident_continue(ch: str) -> bool:
    return _is_ascii_ident_start(ch) or ("0" <= ch <= "9")


def _is_ascii_digit(ch: str) -> bool:
    return "0" <= ch <= "9"


def tokenize(source: str) -> list[Token]:
    """Tokenize a filter DSL expression into a list of tokens ending with EOF."""
    tokens: list[Token] = []
    length = len(source)
    pos = 0

    while pos < length:
        ch = source[pos]

        if ch in " \t\n\r":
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
            else:
                tokens.append(Token(TokenKind.LT, "<", pos))
                pos += 1
            continue

        if ch == ">":
            if pos + 1 < length and source[pos + 1] == "=":
                tokens.append(Token(TokenKind.GE, ">=", pos))
                pos += 2
            else:
                tokens.append(Token(TokenKind.GT, ">", pos))
                pos += 1
            continue

        if ch in ("'", '"'):
            token, pos = _read_string(source, pos)
            tokens.append(token)
            continue

        if ch == "-" or _is_ascii_digit(ch):
            token, pos = _read_number(source, pos)
            tokens.append(token)
            continue

        if _is_ascii_ident_start(ch):
            start = pos
            pos += 1
            while pos < length and _is_ascii_ident_continue(source[pos]):
                pos += 1
            word = source[start:pos]
            kw = _KEYWORDS.get(word.lower())
            if kw is not None:
                tokens.append(Token(kw[0], kw[1], start))
            else:
                tokens.append(Token(TokenKind.IDENT, word, start))
            continue

        raise FilterSyntaxError(f"Unexpected character {ch!r}", pos)

    tokens.append(Token(TokenKind.EOF, None, length))
    return tokens


def _read_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    length = len(source)
    pos = start + 1
    chars: list[str] = []

    while pos < length:
        ch = source[pos]
        if ch == quote:
            return Token(TokenKind.STRING, "".join(chars), start), pos + 1
        if ch == "\\":
            if pos + 1 >= length:
                raise FilterSyntaxError("Unterminated string literal", start)
            esc = source[pos + 1]
            mapped = _ESCAPE_MAP.get(esc)
            if mapped is None:
                raise FilterSyntaxError(f"Invalid escape sequence '\\{esc}'", pos)
            chars.append(mapped)
            pos += 2
            continue
        chars.append(ch)
        pos += 1

    raise FilterSyntaxError("Unterminated string literal", start)


def _read_number(source: str, start: int) -> tuple[Token, int]:
    length = len(source)
    pos = start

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
