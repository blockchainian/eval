"""Splits a filter expression into tokens."""

import re
from collections.abc import Iterator
from dataclasses import dataclass
from decimal import Decimal
from enum import Enum, auto

from .comparisons import Scalar
from .errors import FilterSyntaxError


class TokenKind(Enum):
    IDENTIFIER = auto()
    LITERAL = auto()
    AND = auto()
    OR = auto()
    NOT = auto()
    IN = auto()
    CONTAINS = auto()
    EQUAL = auto()
    NOT_EQUAL = auto()
    LESS = auto()
    LESS_OR_EQUAL = auto()
    GREATER = auto()
    GREATER_OR_EQUAL = auto()
    LEFT_PARENTHESIS = auto()
    RIGHT_PARENTHESIS = auto()
    LEFT_BRACKET = auto()
    RIGHT_BRACKET = auto()
    COMMA = auto()
    DOT = auto()
    END = auto()


@dataclass(frozen=True, slots=True)
class Token:
    kind: TokenKind
    text: str
    position: int
    literal: Scalar = None
    """The parsed value; meaningful only for `LITERAL` tokens."""


_WHITESPACE = re.compile(r"[ \t\n\r]*")
_WORD = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_NUMBER = re.compile(r"-?[0-9]+(?P<fraction>\.[0-9]+)?")
_SYMBOL = re.compile(r"==|!=|<=|>=|[<>()\[\],.]")
_UNESCAPED_TEXT = {
    '"': re.compile(r'[^"\\]*'),
    "'": re.compile(r"[^'\\]*"),
}

_OPERATOR_KEYWORDS = {
    "AND": TokenKind.AND,
    "OR": TokenKind.OR,
    "NOT": TokenKind.NOT,
    "IN": TokenKind.IN,
    "CONTAINS": TokenKind.CONTAINS,
}
_LITERAL_KEYWORDS: dict[str, Scalar] = {"TRUE": True, "FALSE": False, "NULL": None}
_SYMBOL_KINDS = {
    "==": TokenKind.EQUAL,
    "!=": TokenKind.NOT_EQUAL,
    "<": TokenKind.LESS,
    "<=": TokenKind.LESS_OR_EQUAL,
    ">": TokenKind.GREATER,
    ">=": TokenKind.GREATER_OR_EQUAL,
    "(": TokenKind.LEFT_PARENTHESIS,
    ")": TokenKind.RIGHT_PARENTHESIS,
    "[": TokenKind.LEFT_BRACKET,
    "]": TokenKind.RIGHT_BRACKET,
    ",": TokenKind.COMMA,
    ".": TokenKind.DOT,
}
_ESCAPED_CHARACTERS = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}


def tokenize(expression: str) -> Iterator[Token]:
    """Yield tokens lazily, ending with one `END` token.

    Laziness lets the parser report an earlier grammar error before a later
    lexical one.
    """
    position = _skip_whitespace(expression, 0)

    while position < len(expression):
        token = _read_token(expression, position)
        yield token
        position = _skip_whitespace(expression, position + len(token.text))

    yield Token(TokenKind.END, "", len(expression))


def _skip_whitespace(expression: str, position: int) -> int:
    whitespace = _WHITESPACE.match(expression, position)
    return whitespace.end() if whitespace else position


def _read_token(expression: str, position: int) -> Token:
    if word := _WORD.match(expression, position):
        return _create_word_token(word.group(), position)

    if number := _NUMBER.match(expression, position):
        return _create_number_token(number)

    if symbol := _SYMBOL.match(expression, position):
        return Token(_SYMBOL_KINDS[symbol.group()], symbol.group(), position)

    character = expression[position]
    if character in _UNESCAPED_TEXT:
        return _read_string(expression, position)

    if character == "-":
        raise FilterSyntaxError("Expected a digit after '-'", position)

    raise FilterSyntaxError(f"Unexpected character {character!r}", position)


def _create_word_token(word: str, position: int) -> Token:
    keyword = word.upper()

    if keyword in _OPERATOR_KEYWORDS:
        return Token(_OPERATOR_KEYWORDS[keyword], word, position)

    if keyword in _LITERAL_KEYWORDS:
        return Token(TokenKind.LITERAL, word, position, _LITERAL_KEYWORDS[keyword])

    return Token(TokenKind.IDENTIFIER, word, position)


def _create_number_token(number: re.Match[str]) -> Token:
    text = number.group()

    if number["fraction"]:
        return Token(TokenKind.LITERAL, text, number.start(), float(text))

    if number.string.startswith(".", number.end()):
        raise FilterSyntaxError("Expected a digit after the decimal point", number.end())

    # int(text) rejects literals above the interpreter's digit limit; Decimal is exact.
    return Token(TokenKind.LITERAL, text, number.start(), int(Decimal(text)))


def _read_string(expression: str, start: int) -> Token:
    quote = expression[start]
    unescaped_text = _UNESCAPED_TEXT[quote]
    parts: list[str] = []
    position = start + 1

    while text := unescaped_text.match(expression, position):
        parts.append(text.group())
        position = text.end()

        if expression.startswith(quote, position):
            source_text = expression[start : position + 1]
            return Token(TokenKind.LITERAL, source_text, start, "".join(parts))

        # Only a backslash or the end of input can stop the match here.
        escape = expression[position : position + 2]
        if len(escape) < 2:
            break

        if escape[1] not in _ESCAPED_CHARACTERS:
            raise FilterSyntaxError(f"Invalid escape sequence {escape!r}", position)

        parts.append(_ESCAPED_CHARACTERS[escape[1]])
        position += 2

    raise FilterSyntaxError("Unterminated string", start)
