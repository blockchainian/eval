"""Split a filter expression into tokens."""

import re
from collections.abc import Iterator
from dataclasses import dataclass
from enum import Enum

from filter_dsl.conditions import ScalarLiteral
from filter_dsl.errors import FilterSyntaxError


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
    """A lexical unit; `literal` is meaningful only for `TokenKind.LITERAL`."""

    kind: TokenKind
    text: str
    offset: int
    literal: ScalarLiteral = None


_WHITESPACE = re.compile(r"[ \t\n\r]*")
_IDENTIFIER = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_INTEGER_PART = re.compile(r"-?[0-9]+")
_FRACTIONAL_PART = re.compile(r"\.[0-9]+")
_SYMBOL = re.compile(r"==|!=|<=|>=|[()\[\],.<>]")

_KEYWORD_KINDS: dict[str, TokenKind] = {
    "and": TokenKind.AND,
    "or": TokenKind.OR,
    "not": TokenKind.NOT,
    "in": TokenKind.IN,
    "contains": TokenKind.CONTAINS,
}
_KEYWORD_LITERALS: dict[str, ScalarLiteral] = {
    "true": True,
    "false": False,
    "null": None,
}

_PLAIN_STRING_TEXT: dict[str, re.Pattern[str]] = {
    '"': re.compile(r'[^"\\]*'),
    "'": re.compile(r"[^'\\]*"),
}
_ESCAPED_CHARACTERS: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


def tokenize(expression: str) -> Iterator[Token]:
    """Yield tokens lazily, finishing with a single `TokenKind.END` token.

    Laziness lets the parser report an earlier grammar error before a later
    lexical error.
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
    first_character = expression[offset]

    if first_character in _PLAIN_STRING_TEXT:
        return _read_string(expression, offset)

    if first_character in "-0123456789":
        return _read_number(expression, offset)

    word = _IDENTIFIER.match(expression, offset)
    if word:
        return _classify_word(word.group(), offset)

    symbol = _SYMBOL.match(expression, offset)
    if symbol:
        return Token(TokenKind(symbol.group()), symbol.group(), offset)

    raise FilterSyntaxError(f"Unexpected character {first_character!r}", offset)


def _classify_word(word: str, offset: int) -> Token:
    lowercase_word = word.lower()

    if lowercase_word in _KEYWORD_LITERALS:
        return Token(TokenKind.LITERAL, word, offset, _KEYWORD_LITERALS[lowercase_word])

    kind = _KEYWORD_KINDS.get(lowercase_word, TokenKind.IDENTIFIER)
    return Token(kind, word, offset)


def _read_number(expression: str, offset: int) -> Token:
    integer_part = _INTEGER_PART.match(expression, offset)
    if not integer_part:
        raise FilterSyntaxError("Expected a digit after '-'", offset)

    integer_end = integer_part.end()
    if not expression.startswith(".", integer_end):
        integer_text = integer_part.group()
        return Token(
            TokenKind.LITERAL,
            integer_text,
            offset,
            _convert_integer(integer_text, offset),
        )

    fractional_part = _FRACTIONAL_PART.match(expression, integer_end)
    if not fractional_part:
        raise FilterSyntaxError("Expected a digit after the decimal point", integer_end)

    float_text = expression[offset : fractional_part.end()]
    return Token(TokenKind.LITERAL, float_text, offset, float(float_text))


def _convert_integer(integer_text: str, offset: int) -> int:
    try:
        return int(integer_text)
    except ValueError as error:
        # Python caps the number of digits it converts, to avoid quadratic time.
        raise FilterSyntaxError("Integer literal has too many digits", offset) from error


def _read_string(expression: str, offset: int) -> Token:
    """Read a quoted string; an unterminated one is reported at its opening quote."""
    quote = expression[offset]
    plain_text_pattern = _PLAIN_STRING_TEXT[quote]
    decoded_parts: list[str] = []
    position = offset + 1

    while True:
        plain_text = plain_text_pattern.match(expression, position)
        if plain_text:
            decoded_parts.append(plain_text.group())
            position = plain_text.end()

        if position == len(expression):
            raise FilterSyntaxError("Unterminated string", offset)

        if expression[position] == quote:
            source_text = expression[offset : position + 1]
            return Token(TokenKind.LITERAL, source_text, offset, "".join(decoded_parts))

        # Plain text stops only at the quote or a backslash, so this is an escape.
        escape_offset = position
        if escape_offset + 1 == len(expression):
            raise FilterSyntaxError("Unterminated string", offset)

        escaped_character = expression[escape_offset + 1]
        if escaped_character not in _ESCAPED_CHARACTERS:
            raise FilterSyntaxError(
                f"Invalid escape sequence '\\{escaped_character}'", escape_offset
            )

        decoded_parts.append(_ESCAPED_CHARACTERS[escaped_character])
        position = escape_offset + 2
