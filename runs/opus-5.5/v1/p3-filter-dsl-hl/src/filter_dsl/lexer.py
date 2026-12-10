"""Tokenizer for the filter DSL."""

from dataclasses import dataclass
from enum import Enum, auto

from .errors import FilterSyntaxError

Scalar = str | int | float | bool | None


class TokenKind(Enum):
    IDENT = auto()
    KEYWORD = auto()
    STRING = auto()
    NUMBER = auto()
    OPERATOR = auto()
    PUNCT = auto()
    EOF = auto()


@dataclass(frozen=True)
class Token:
    kind: TokenKind
    text: str
    position: int
    value: Scalar = None


KEYWORDS: frozenset[str] = frozenset({"AND", "OR", "NOT", "IN", "CONTAINS", "TRUE", "FALSE", "NULL"})

_WHITESPACE = " \t\n\r"
_PUNCTUATION = "()[],."
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}


def _is_ident_start(char: str) -> bool:
    return char == "_" or ("A" <= char <= "Z") or ("a" <= char <= "z")


def _is_ident_char(char: str) -> bool:
    return _is_ident_start(char) or _is_digit(char)


def _is_digit(char: str) -> bool:
    return "0" <= char <= "9"


def _read_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    chars: list[str] = []
    index = start + 1

    while index < len(source):
        char = source[index]

        if char == quote:
            text = source[start : index + 1]
            return Token(TokenKind.STRING, text, start, "".join(chars)), index + 1

        if char == "\\":
            if index + 1 >= len(source):
                raise FilterSyntaxError("Unterminated string literal", start)

            escaped = _ESCAPES.get(source[index + 1])
            if escaped is None:
                raise FilterSyntaxError("Invalid escape sequence", index)

            chars.append(escaped)
            index += 2
            continue

        chars.append(char)
        index += 1

    raise FilterSyntaxError("Unterminated string literal", start)


def _read_number(source: str, start: int) -> tuple[Token, int]:
    index = start
    if source[index] == "-":
        index += 1

    if index >= len(source) or not _is_digit(source[index]):
        raise FilterSyntaxError("Expected digit after '-'", start)

    while index < len(source) and _is_digit(source[index]):
        index += 1

    is_float = index < len(source) and source[index] == "."
    if is_float:
        dot = index
        index += 1
        if index >= len(source) or not _is_digit(source[index]):
            raise FilterSyntaxError("Expected digit after decimal point", dot)

        while index < len(source) and _is_digit(source[index]):
            index += 1

    text = source[start:index]
    value: int | float = float(text) if is_float else int(text)
    return Token(TokenKind.NUMBER, text, start, value), index


def _read_word(source: str, start: int) -> tuple[Token, int]:
    index = start + 1
    while index < len(source) and _is_ident_char(source[index]):
        index += 1

    text = source[start:index]
    upper = text.upper()
    if upper not in KEYWORDS:
        return Token(TokenKind.IDENT, text, start), index

    literals: dict[str, Scalar] = {"TRUE": True, "FALSE": False, "NULL": None}
    return Token(TokenKind.KEYWORD, upper, start, literals.get(upper)), index


def _read_operator(source: str, start: int) -> tuple[Token, int]:
    pair = source[start : start + 2]
    if pair in ("==", "!=", "<=", ">="):
        return Token(TokenKind.OPERATOR, pair, start), start + 2

    char = source[start]
    if char in "<>":
        return Token(TokenKind.OPERATOR, char, start), start + 1

    raise FilterSyntaxError(f"Unexpected character {char!r}", start)


def tokenize(source: str) -> list[Token]:
    """Split ``source`` into tokens, ending with an EOF token at ``len(source)``."""
    tokens: list[Token] = []
    index = 0

    while index < len(source):
        char = source[index]

        if char in _WHITESPACE:
            index += 1
            continue

        if char in _PUNCTUATION:
            tokens.append(Token(TokenKind.PUNCT, char, index))
            index += 1
        elif char in "\"'":
            token, index = _read_string(source, index)
            tokens.append(token)
        elif char == "-" or _is_digit(char):
            token, index = _read_number(source, index)
            tokens.append(token)
        elif _is_ident_start(char):
            token, index = _read_word(source, index)
            tokens.append(token)
        elif char in "=!<>":
            token, index = _read_operator(source, index)
            tokens.append(token)
        else:
            raise FilterSyntaxError(f"Unexpected character {char!r}", index)

    tokens.append(Token(TokenKind.EOF, "", len(source)))
    return tokens
