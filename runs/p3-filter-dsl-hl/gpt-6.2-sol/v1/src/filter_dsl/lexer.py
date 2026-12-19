"""Tokenize filter expressions and track character offsets."""

from collections.abc import Iterator
from dataclasses import dataclass
from decimal import Decimal
import re
from typing import TypeAlias

from .errors import FilterSyntaxError

Scalar: TypeAlias = str | int | float | bool | None

_IDENTIFIER = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_INTEGER = re.compile(r"-?[0-9]+")
_DIGITS = re.compile(r"[0-9]+")
_KEYWORDS = frozenset({"AND", "OR", "NOT", "IN", "CONTAINS"})
_LITERALS = {"TRUE": True, "FALSE": False, "NULL": None}
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}


@dataclass(frozen=True, slots=True)
class Token:
    kind: str
    offset: int
    value: Scalar = None


def _read_string(source: str, start: int) -> tuple[str, int]:
    quote = source[start]
    offset = start + 1
    characters: list[str] = []
    while offset < len(source):
        character = source[offset]
        if character == quote:
            return "".join(characters), offset + 1
        if character == "\\":
            if offset + 1 == len(source):
                break
            escaped = source[offset + 1]
            if escaped not in _ESCAPES:
                raise FilterSyntaxError("Invalid string escape", offset)
            characters.append(_ESCAPES[escaped])
            offset += 2
        else:
            characters.append(character)
            offset += 1

    raise FilterSyntaxError("Unterminated string", len(source))


def _read_number(source: str, start: int) -> tuple[int | float, int]:
    integer = _INTEGER.match(source, start)
    if integer is None:
        raise FilterSyntaxError("Expected a digit after '-'", start)

    end = integer.end()
    if end < len(source) and source[end] == ".":
        fraction = _DIGITS.match(source, end + 1)
        if fraction is None:
            raise FilterSyntaxError("Expected fractional digits", end)
        end = fraction.end()
        return float(source[start:end]), end

    digits = integer[0]
    try:
        return int(digits), end
    except ValueError:
        # Decimal conversion preserves integers beyond Python's string limit.
        return int(Decimal(digits)), end


def tokenize(source: str) -> Iterator[Token]:
    offset = 0
    while offset < len(source):
        start = offset
        character = source[offset]
        offset += 1
        if character in " \t\n\r":
            continue

        identifier = _IDENTIFIER.match(source, start)
        if identifier is not None:
            offset = identifier.end()
            word = identifier[0]
            keyword = word.upper()
            if keyword in _LITERALS:
                yield Token("literal", start, _LITERALS[keyword])
            elif keyword in _KEYWORDS:
                yield Token(keyword, start)
            else:
                yield Token("identifier", start, word)
        elif character in "\"'":
            value, offset = _read_string(source, start)
            yield Token("literal", start, value)
        elif character in "-0123456789":
            value, offset = _read_number(source, start)
            yield Token("literal", start, value)
        elif character in "!=<>":
            if offset < len(source) and source[offset] == "=":
                offset += 1
                yield Token(character + "=", start)
            elif character in "<>":
                yield Token(character, start)
            else:
                raise FilterSyntaxError(f"Unexpected character {character!r}", start)
        elif character in "()[],.":
            yield Token(character, start)
        else:
            raise FilterSyntaxError(f"Unexpected character {character!r}", start)

    yield Token("end", len(source))
