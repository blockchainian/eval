"""Splits filter expression text into tokens."""

import re
from collections.abc import Iterator
from dataclasses import dataclass
from enum import Enum

from .errors import FilterSyntaxError
from .predicates import Scalar


class TokenKind(Enum):
    IDENTIFIER = "identifier"
    LITERAL = "literal"
    AND = "AND"
    OR = "OR"
    NOT = "NOT"
    IN = "IN"
    CONTAINS = "CONTAINS"
    LEFT_PARENTHESIS = "("
    RIGHT_PARENTHESIS = ")"
    LEFT_BRACKET = "["
    RIGHT_BRACKET = "]"
    COMMA = ","
    DOT = "."
    EQUAL = "=="
    NOT_EQUAL = "!="
    LESS = "<"
    LESS_OR_EQUAL = "<="
    GREATER = ">"
    GREATER_OR_EQUAL = ">="
    END = "end of input"


@dataclass(frozen=True, slots=True)
class Token:
    """A lexical unit; `literal` is meaningful only for LITERAL tokens."""

    kind: TokenKind
    text: str
    offset: int
    literal: Scalar = None


_WHITESPACE = " \t\n\r"
_WORD_PATTERN = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_NUMBER_PATTERN = re.compile(r"-?[0-9]+(?P<fraction>\.[0-9]+)?")

_KEYWORD_OPERATORS = {
    "and": TokenKind.AND,
    "or": TokenKind.OR,
    "not": TokenKind.NOT,
    "in": TokenKind.IN,
    "contains": TokenKind.CONTAINS,
}
_KEYWORD_LITERALS: dict[str, Scalar] = {"true": True, "false": False, "null": None}

# Two-character symbols come first so that "<=" is not read as "<".
_SYMBOLS = (
    TokenKind.EQUAL,
    TokenKind.NOT_EQUAL,
    TokenKind.LESS_OR_EQUAL,
    TokenKind.GREATER_OR_EQUAL,
    TokenKind.LESS,
    TokenKind.GREATER,
    TokenKind.LEFT_PARENTHESIS,
    TokenKind.RIGHT_PARENTHESIS,
    TokenKind.LEFT_BRACKET,
    TokenKind.RIGHT_BRACKET,
    TokenKind.COMMA,
    TokenKind.DOT,
)

_ESCAPED_CHARACTERS = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}


def iterate_tokens(source: str) -> Iterator[Token]:
    """Yield tokens lazily, ending with an END token.

    Laziness lets the parser report an earlier grammar error before a later
    lexical one.
    """
    offset = 0
    while offset < len(source):
        if source[offset] in _WHITESPACE:
            offset += 1
            continue

        token = _read_token(source, offset)
        yield token
        offset += len(token.text)

    yield Token(TokenKind.END, "", len(source))


def _read_token(source: str, offset: int) -> Token:
    word_match = _WORD_PATTERN.match(source, offset)
    if word_match:
        return _create_word_token(word_match.group(), offset)

    character = source[offset]
    if character in "\"'":
        return _read_string(source, offset)

    number_match = _NUMBER_PATTERN.match(source, offset)
    if number_match:
        return _create_number_token(source, number_match)

    for symbol in _SYMBOLS:
        if source.startswith(symbol.value, offset):
            return Token(symbol, symbol.value, offset)

    if character == "-":
        raise FilterSyntaxError("expected a digit after '-'", offset)
    raise FilterSyntaxError(f"unexpected character {character!r}", offset)


def _create_word_token(word: str, offset: int) -> Token:
    keyword = word.lower()
    if keyword in _KEYWORD_OPERATORS:
        return Token(_KEYWORD_OPERATORS[keyword], word, offset)
    if keyword in _KEYWORD_LITERALS:
        return Token(TokenKind.LITERAL, word, offset, _KEYWORD_LITERALS[keyword])
    return Token(TokenKind.IDENTIFIER, word, offset)


def _create_number_token(source: str, number_match: re.Match[str]) -> Token:
    text = number_match.group()
    offset = number_match.start()
    if number_match.group("fraction"):
        return Token(TokenKind.LITERAL, text, offset, float(text))

    if source.startswith(".", number_match.end()):
        raise FilterSyntaxError("expected a digit after '.'", number_match.end())

    try:
        integer = int(text)
    except ValueError as error:
        # Python caps the number of digits it converts from text.
        raise FilterSyntaxError("integer literal is too long", offset) from error
    return Token(TokenKind.LITERAL, text, offset, integer)


def _read_string(source: str, start: int) -> Token:
    quote = source[start]
    characters: list[str] = []
    position = start + 1

    while position < len(source):
        character = source[position]

        if character == quote:
            text = source[start : position + 1]
            return Token(TokenKind.LITERAL, text, start, "".join(characters))

        if character != "\\":
            characters.append(character)
            position += 1
            continue

        escape_code = source[position + 1 : position + 2]
        if not escape_code:
            break
        if escape_code not in _ESCAPED_CHARACTERS:
            raise FilterSyntaxError(f"invalid escape sequence '\\{escape_code}'", position)
        characters.append(_ESCAPED_CHARACTERS[escape_code])
        position += 2

    raise FilterSyntaxError("unterminated string", start)
