"""Scan filter text into tokens with source offsets."""

import re
from collections.abc import Iterator
from dataclasses import dataclass
from typing import TypeAlias

from .errors import FilterSyntaxError

_Scalar: TypeAlias = str | int | float | bool | None

_IDENTIFIER = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_NUMBER = re.compile(r"-?[0-9]+(?:\.[0-9]+)?")
_KEYWORDS = frozenset(("AND", "OR", "NOT", "IN", "CONTAINS"))
_LITERALS = {"TRUE": True, "FALSE": False, "NULL": None}
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}
_DOUBLE_OPERATORS = frozenset(("==", "!=", "<=", ">="))


@dataclass(frozen=True, slots=True)
class _Token:
    kind: str
    offset: int
    value: _Scalar = None


def _read_string(source: str, start: int) -> tuple[str, int]:
    quote = source[start]
    characters: list[str] = []
    offset = start + 1

    while offset < len(source):
        character = source[offset]
        if character == quote:
            return "".join(characters), offset + 1

        if character == "\\":
            escape_offset = offset
            offset += 1
            if offset == len(source):
                break
            if source[offset] not in _ESCAPES:
                raise FilterSyntaxError("Invalid string escape", escape_offset)
            character = _ESCAPES[source[offset]]

        characters.append(character)
        offset += 1

    raise FilterSyntaxError("Unterminated string", len(source))


def _read_integer(literal: str) -> int:
    # Convert in chunks so Python's integer string conversion limit does not
    # impose a length limit on DSL literals.
    negative = literal.startswith("-")
    digits = literal.removeprefix("-")
    if len(digits) <= 640:
        return int(literal)

    value = 0

    for offset in range(0, len(digits), 640):
        chunk = digits[offset:offset + 640]
        value = value * 10 ** len(chunk) + int(chunk)

    return -value if negative else value


def _scan(source: str) -> Iterator[_Token]:
    offset = 0

    while offset < len(source):
        start = offset
        character = source[start]
        if character in " \t\n\r":
            offset += 1
            continue

        identifier = _IDENTIFIER.match(source, start)
        if identifier is not None:
            offset = identifier.end()
            value = identifier[0]
            keyword = value.upper()
            if keyword in _KEYWORDS:
                yield _Token(keyword, start)
            elif keyword in _LITERALS:
                yield _Token("literal", start, _LITERALS[keyword])
            else:
                yield _Token("identifier", start, value)
            continue

        if character in "\"'":
            value, offset = _read_string(source, start)
            yield _Token("literal", start, value)
            continue

        if character in "-0123456789":
            number = _NUMBER.match(source, start)
            if number is None:
                raise FilterSyntaxError("Expected a digit after '-'", start)

            offset = number.end()
            literal = number[0]
            if "." not in literal and source[offset:offset + 1] == ".":
                raise FilterSyntaxError("Expected digits after decimal point", offset)
            value = float(literal) if "." in literal else _read_integer(literal)
            yield _Token("literal", start, value)
            continue

        pair = source[start:start + 2]
        if pair in _DOUBLE_OPERATORS:
            offset += 2
            yield _Token(pair, start)
            continue

        if character in "()[],.<>":
            offset += 1
            yield _Token(character, start)
            continue

        raise FilterSyntaxError(f"Unexpected character {character!r}", start)

    yield _Token("end of input", len(source))
