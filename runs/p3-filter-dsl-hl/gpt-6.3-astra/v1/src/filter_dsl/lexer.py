import re
from collections.abc import Iterator
from dataclasses import dataclass
from decimal import Decimal
from typing import TypeAlias

from .errors import FilterSyntaxError

Scalar: TypeAlias = str | int | float | bool | None


@dataclass(frozen=True, slots=True)
class Token:
    kind: str
    position: int
    value: Scalar = None


_WORD = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_NUMBER = re.compile(r"-?[0-9]+(?:\.[0-9]*)?")
_KEYWORDS = {"and", "or", "not", "in", "contains"}
_CONSTANTS = {"true": True, "false": False, "null": None}
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}


def _read_string(source: str, start: int) -> tuple[str, int]:
    chars: list[str] = []
    pos = start + 1
    while pos < len(source):
        char = source[pos]
        if char == source[start]:
            return "".join(chars), pos + 1

        if char == "\\":
            if pos + 1 == len(source):
                break
            if source[pos + 1] not in _ESCAPES:
                raise FilterSyntaxError("Invalid escape", pos)

            pos += 1
            char = _ESCAPES[source[pos]]

        chars.append(char)
        pos += 1

    raise FilterSyntaxError("Unterminated string", len(source))


def tokenize(source: str) -> Iterator[Token]:
    pos = 0
    while pos < len(source):
        char = source[pos]
        if char in " \t\n\r":
            pos += 1
        elif char in "\"'":
            value, end = _read_string(source, pos)
            yield Token("literal", pos, value)
            pos = end
        elif word := _WORD.match(source, pos):
            name = word.group()
            lower = name.lower()
            if lower in _CONSTANTS:
                yield Token("literal", pos, _CONSTANTS[lower])
            elif lower in _KEYWORDS:
                yield Token(lower, pos)
            else:
                yield Token("identifier", pos, name)
            pos = word.end()
        elif number := _NUMBER.match(source, pos):
            digits = number.group()
            if digits.endswith("."):
                raise FilterSyntaxError("Expected fractional digits", number.end() - 1)

            if "." in digits:
                yield Token("literal", pos, float(digits))
            else:
                # Decimal avoids Python's length limit on integer string conversions.
                yield Token("literal", pos, int(Decimal(digits)))
            pos = number.end()
        elif source[pos:pos + 2] in {"==", "!=", "<=", ">="}:
            yield Token(source[pos:pos + 2], pos)
            pos += 2
        elif char in "()[],.<>":
            yield Token(char, pos)
            pos += 1
        else:
            raise FilterSyntaxError(f"Unexpected character {char!r}", pos)

    yield Token("end", pos)
