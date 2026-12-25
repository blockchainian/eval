"""Convert a filter expression into a stream of tokens."""

import re
from collections.abc import Iterator
from dataclasses import dataclass
from decimal import Decimal
from enum import Enum, auto
from typing import TypeAlias

from .errors import FilterSyntaxError

Literal: TypeAlias = str | int | float | bool | None


class TokenKind(Enum):
    IDENTIFIER = auto()
    LITERAL = auto()
    COMPARISON = auto()
    IN = auto()
    AND = auto()
    OR = auto()
    NOT = auto()
    LEFT_PAREN = auto()
    RIGHT_PAREN = auto()
    LEFT_BRACKET = auto()
    RIGHT_BRACKET = auto()
    COMMA = auto()
    DOT = auto()
    END = auto()


@dataclass(frozen=True, slots=True)
class Token:
    """A lexical unit; `literal` is meaningful only for LITERAL tokens."""

    kind: TokenKind
    text: str
    offset: int
    literal: Literal = None


_WHITESPACE = re.compile(r"[ \t\n\r]*")
_WORD = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_NUMBER = re.compile(r"-?[0-9]+(?P<fraction>\.[0-9]+)?")
_SYMBOL = re.compile(r"==|!=|<=|>=|[<>()\[\],.]")
_PLAIN_STRING_TEXT = re.compile(r"[^\\\"']+")

_KEYWORD_KINDS = {
    "and": TokenKind.AND,
    "or": TokenKind.OR,
    "not": TokenKind.NOT,
    "in": TokenKind.IN,
    "contains": TokenKind.COMPARISON,
}
_KEYWORD_LITERALS: dict[str, Literal] = {"true": True, "false": False, "null": None}
_PUNCTUATION_KINDS = {
    "(": TokenKind.LEFT_PAREN,
    ")": TokenKind.RIGHT_PAREN,
    "[": TokenKind.LEFT_BRACKET,
    "]": TokenKind.RIGHT_BRACKET,
    ",": TokenKind.COMMA,
    ".": TokenKind.DOT,
}
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}


def tokenize(expression: str) -> Iterator[Token]:
    """Yield tokens lazily, ending with a single END token.

    Laziness lets the parser report a grammar error before the lexer reaches
    a later lexical error, so the leftmost error always wins.
    """
    offset = _skip_whitespace(expression, 0)

    while offset < len(expression):
        token = _read_token(expression, offset)
        yield token
        offset = _skip_whitespace(expression, offset + len(token.text))

    yield Token(TokenKind.END, "", len(expression))


def _skip_whitespace(expression: str, offset: int) -> int:
    whitespace = _WHITESPACE.match(expression, offset)
    return whitespace.end() if whitespace else offset


def _read_token(expression: str, offset: int) -> Token:
    character = expression[offset]

    if character in "\"'":
        return _read_string(expression, offset)

    if word := _WORD.match(expression, offset):
        return _classify_word(word.group(), offset)

    if number := _NUMBER.match(expression, offset):
        return _read_number(expression, number)

    if symbol := _SYMBOL.match(expression, offset):
        text = symbol.group()
        return Token(_PUNCTUATION_KINDS.get(text, TokenKind.COMPARISON), text, offset)

    raise FilterSyntaxError(f"Unexpected character {character!r}", offset)


def _classify_word(word: str, offset: int) -> Token:
    keyword = word.lower()

    if keyword in _KEYWORD_LITERALS:
        return Token(TokenKind.LITERAL, word, offset, _KEYWORD_LITERALS[keyword])

    return Token(_KEYWORD_KINDS.get(keyword, TokenKind.IDENTIFIER), word, offset)


def _read_number(expression: str, number: re.Match[str]) -> Token:
    text = number.group()

    if number["fraction"]:
        return Token(TokenKind.LITERAL, text, number.start(), float(text))

    if expression.startswith(".", number.end()):
        raise FilterSyntaxError("Expected a digit after the decimal point", number.end())

    # int(text) rejects strings beyond the interpreter's digit limit; Decimal does not.
    return Token(TokenKind.LITERAL, text, number.start(), int(Decimal(text)))


def _read_string(expression: str, start: int) -> Token:
    quote = expression[start]
    parts: list[str] = []
    offset = start + 1

    while offset < len(expression):
        character = expression[offset]

        if character == quote:
            text = expression[start : offset + 1]
            return Token(TokenKind.LITERAL, text, start, "".join(parts))

        if character == "\\":
            escape = expression[offset + 1 : offset + 2]
            if not escape:
                break
            if escape not in _ESCAPES:
                raise FilterSyntaxError(f"Invalid escape sequence '\\{escape}'", offset)
            parts.append(_ESCAPES[escape])
            offset += 2
            continue

        # A plain run, or the other quote character standing for itself.
        plain_text = _PLAIN_STRING_TEXT.match(expression, offset)
        part = plain_text.group() if plain_text else character
        parts.append(part)
        offset += len(part)

    raise FilterSyntaxError("Unterminated string", start)
