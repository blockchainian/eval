from collections.abc import Iterator
from dataclasses import dataclass
from string import ascii_letters, digits
from typing import TypeAlias

from .errors import FilterSyntaxError

Scalar: TypeAlias = str | int | float | bool | None

_IDENTIFIER_START = ascii_letters + "_"
_IDENTIFIER_PART = _IDENTIFIER_START + digits
_KEYWORDS = frozenset({"and", "or", "not", "in", "contains"})
_CONSTANTS: dict[str, Scalar] = {"true": True, "false": False, "null": None}
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}


@dataclass(frozen=True, slots=True)
class Token:
    kind: str
    offset: int
    value: Scalar = None


def _scan_string(source: str, start: int) -> tuple[str, int]:
    quote = source[start]
    offset = start + 1
    characters: list[str] = []

    while offset < len(source):
        char = source[offset]
        if char == quote:
            return "".join(characters), offset + 1

        if char == "\\":
            escape = offset
            offset += 1
            if offset == len(source):
                break
            if source[offset] not in _ESCAPES:
                raise FilterSyntaxError("Invalid string escape", escape)

            char = _ESCAPES[source[offset]]

        characters.append(char)
        offset += 1

    raise FilterSyntaxError("Unterminated string", len(source))


def _scan_number(source: str, start: int) -> tuple[int | float, int]:
    offset = start
    if source[offset] == "-":
        offset += 1
        if offset == len(source) or source[offset] not in digits:
            raise FilterSyntaxError("Expected a digit after '-'", start)

    while offset < len(source) and source[offset] in digits:
        offset += 1

    if offset < len(source) and source[offset] == ".":
        dot = offset
        offset += 1
        if offset == len(source) or source[offset] not in digits:
            raise FilterSyntaxError("Expected a fractional digit", dot)

        while offset < len(source) and source[offset] in digits:
            offset += 1

        return float(source[start:offset]), offset

    # Convert in chunks so Python's configurable decimal digit limit does not
    # impose an extra restriction on DSL integer literals.
    first_digit = start + int(source[start] == "-")
    value = 0
    for index in range(first_digit, offset, 500):
        chunk = source[index:min(index + 500, offset)]
        value = value * 10 ** len(chunk) + int(chunk)

    if source[start] == "-":
        value = -value

    return value, offset


def tokenize(source: str) -> Iterator[Token]:
    offset = 0
    while offset < len(source):
        start = offset
        char = source[offset]
        offset += 1

        if char in " \t\n\r":
            continue

        if char in _IDENTIFIER_START:
            while offset < len(source) and source[offset] in _IDENTIFIER_PART:
                offset += 1

            name = source[start:offset]
            keyword = name.lower()
            if keyword in _KEYWORDS:
                yield Token(keyword, start)
            elif keyword in _CONSTANTS:
                yield Token("literal", start, _CONSTANTS[keyword])
            else:
                yield Token("identifier", start, name)
        elif char in "\"'":
            value, offset = _scan_string(source, start)
            yield Token("literal", start, value)
        elif char in digits or char == "-":
            value, offset = _scan_number(source, start)
            yield Token("literal", start, value)
        elif char in "=!<>":
            if offset < len(source) and source[offset] == "=":
                offset += 1
            elif char in "=!":
                raise FilterSyntaxError(f"Unexpected character {char!r}", start)

            yield Token(source[start:offset], start)
        elif char in "()[].,":
            yield Token(char, start)
        else:
            raise FilterSyntaxError(f"Unexpected character {char!r}", start)

    yield Token("end", len(source))
