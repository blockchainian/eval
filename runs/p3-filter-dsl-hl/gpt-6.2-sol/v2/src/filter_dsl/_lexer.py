import re
from collections.abc import Iterator
from dataclasses import dataclass
from decimal import Decimal
from typing import TypeAlias

from ._errors import FilterSyntaxError

Scalar: TypeAlias = str | int | float | bool | None

_IDENTIFIER = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_NUMBER = re.compile(r"-?[0-9]+(?:\.[0-9]+)?")
_KEYWORDS = {"AND", "OR", "NOT", "IN", "CONTAINS"}
_LITERALS = {"TRUE": True, "FALSE": False, "NULL": None}
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}


@dataclass(frozen=True, slots=True)
class Token:
    kind: str
    offset: int
    value: Scalar = None


def _read_string(source: str, offset: int) -> tuple[str, int]:
    quote = source[offset]
    cursor = offset + 1
    parts: list[str] = []
    while cursor < len(source):
        char = source[cursor]
        if char == quote:
            return "".join(parts), cursor + 1
        if char == "\\":
            cursor += 1
            if cursor == len(source):
                break
            char = source[cursor]
            if char not in _ESCAPES:
                raise FilterSyntaxError("Invalid string escape", cursor - 1)
            char = _ESCAPES[char]
        parts.append(char)
        cursor += 1

    raise FilterSyntaxError("Unterminated string", len(source))


def _read_number(source: str, offset: int) -> tuple[int | float, int]:
    match = _NUMBER.match(source, offset)
    if match is None:
        raise FilterSyntaxError("Expected a digit after '-'", offset)

    end = match.end()
    number = match.group()
    if "." in number:
        return float(number), end
    if end < len(source) and source[end] == ".":
        raise FilterSyntaxError("Expected fractional digits after '.'", end)
    try:
        return int(number), end
    except ValueError:
        # Decimal conversion remains exact above Python's int string limit.
        return int(Decimal(number)), end


def tokenize(source: str) -> Iterator[Token]:
    cursor = 0
    while cursor < len(source):
        start = cursor
        char = source[cursor]
        cursor += 1
        if char in " \t\n\r":
            continue
        if match := _IDENTIFIER.match(source, start):
            name = match.group()
            cursor = match.end()
            keyword = name.upper()
            if keyword in _LITERALS:
                yield Token("scalar", start, _LITERALS[keyword])
            elif keyword in _KEYWORDS:
                yield Token(keyword, start)
            else:
                yield Token("identifier", start, name)
        elif char in "\"'":
            string, cursor = _read_string(source, start)
            yield Token("scalar", start, string)
        elif char in "-0123456789":
            number, cursor = _read_number(source, start)
            yield Token("scalar", start, number)
        elif char in "=!<>":
            if cursor < len(source) and source[cursor] == "=":
                cursor += 1
                yield Token(char + "=", start)
            elif char in "<>":
                yield Token(char, start)
            else:
                raise FilterSyntaxError(f"Expected '=' after '{char}'", start)
        elif char in "()[],.":
            yield Token(char, start)
        else:
            raise FilterSyntaxError(f"Unexpected character {char!r}", start)

    yield Token("end", len(source))
