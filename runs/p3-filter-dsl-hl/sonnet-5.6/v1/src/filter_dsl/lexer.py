"""Turn a filter expression into a lazy stream of tokens."""

import re
from collections.abc import Iterator
from dataclasses import dataclass

from .errors import FilterSyntaxError

Scalar = str | int | float | bool | None

_WHITESPACE = " \t\n\r"
_KEYWORD_OPERATORS = frozenset({"and", "or", "not", "in", "contains"})
_KEYWORD_LITERALS: dict[str, Scalar] = {"true": True, "false": False, "null": None}
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}

_IDENTIFIER = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_NUMBER = re.compile(r"-?[0-9]+(\.[0-9]*)?")
_SYMBOL = re.compile(r"==|!=|<=|>=|[<>()\[\],.]")


@dataclass(frozen=True, slots=True)
class Token:
    """A token of kind "identifier", "literal", "end", or a symbol/keyword itself."""

    kind: str
    offset: int
    value: Scalar = None


def tokenize(expression: str) -> Iterator[Token]:
    """Yield tokens on demand, so that the leftmost error is reported first."""
    position = 0
    length = len(expression)

    while position < length:
        character = expression[position]

        if character in _WHITESPACE:
            position += 1
        elif character in "\"'":
            text, end = _read_string(expression, position)
            yield Token("literal", position, text)
            position = end
        elif match := _IDENTIFIER.match(expression, position):
            yield _classify_word(match.group(), position)
            position = match.end()
        elif match := _NUMBER.match(expression, position):
            yield Token("literal", position, _convert_number(match, position))
            position = match.end()
        elif match := _SYMBOL.match(expression, position):
            yield Token(match.group(), position)
            position = match.end()
        else:
            raise FilterSyntaxError(f"unexpected character {character!r}", position)

    yield Token("end", length)


def _classify_word(word: str, offset: int) -> Token:
    keyword = word.lower()

    if keyword in _KEYWORD_OPERATORS:
        return Token(keyword, offset)
    if keyword in _KEYWORD_LITERALS:
        return Token("literal", offset, _KEYWORD_LITERALS[keyword])
    return Token("identifier", offset, word)


def _convert_number(match: re.Match[str], offset: int) -> int | float:
    text = match.group()

    if text.endswith("."):
        raise FilterSyntaxError("expected a digit after '.'", match.end() - 1)
    if "." in text:
        return float(text)

    try:
        return int(text)
    except ValueError:
        # Python limits the number of digits it converts to an int.
        raise FilterSyntaxError("integer literal is too long", offset) from None


def _read_string(expression: str, start: int) -> tuple[str, int]:
    """Return the decoded string starting at `start` and the offset after it."""
    quote = expression[start]
    characters: list[str] = []
    position = start + 1
    length = len(expression)

    while position < length:
        character = expression[position]

        if character == quote:
            return "".join(characters), position + 1

        if character == "\\":
            if position + 1 == length:
                break
            escaped = expression[position + 1]
            if escaped not in _ESCAPES:
                raise FilterSyntaxError("invalid escape sequence", position)
            characters.append(_ESCAPES[escaped])
            position += 2
        else:
            characters.append(character)
            position += 1

    raise FilterSyntaxError("unterminated string", length)
