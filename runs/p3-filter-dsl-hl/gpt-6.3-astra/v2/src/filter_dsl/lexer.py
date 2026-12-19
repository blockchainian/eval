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
    offset: int
    value: Scalar = None


_WORD = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_NUMBER = re.compile(r"-?[0-9]+(?:\.[0-9]+)?")
_KEYWORDS = {"and", "or", "not", "in", "contains"}
_CONSTANTS = {"true": True, "false": False, "null": None}
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}


def _read_string(source: str, start: int) -> tuple[str, int]:
    quote = source[start]
    chars: list[str] = []
    pos = start + 1
    while pos < len(source):
        char = source[pos]
        if char == quote:
            return "".join(chars), pos + 1

        if char == "\\":
            pos += 1
            if pos == len(source):
                raise FilterSyntaxError("Incomplete escape", pos)
            if source[pos] not in _ESCAPES:
                raise FilterSyntaxError("Invalid escape", pos - 1)
            char = _ESCAPES[source[pos]]

        chars.append(char)
        pos += 1

    raise FilterSyntaxError("Unterminated string", pos)


def tokenize(source: str) -> Iterator[Token]:
    pos = 0
    while pos < len(source):
        start = pos
        char = source[pos]
        if char in " \t\n\r":
            pos += 1
        elif char in "'\"":
            value, pos = _read_string(source, start)
            yield Token("scalar", start, value)
        elif word := _WORD.match(source, pos):
            pos = word.end()
            name = word.group()
            lower = name.lower()
            if lower in _CONSTANTS:
                yield Token("scalar", start, _CONSTANTS[lower])
            elif lower in _KEYWORDS:
                yield Token(lower, start)
            else:
                yield Token("identifier", start, name)
        elif number := _NUMBER.match(source, pos):
            pos = number.end()
            raw = number.group()
            if "." in raw:
                yield Token("scalar", start, float(raw))
            else:
                if source.startswith(".", pos):
                    raise FilterSyntaxError("Expected fractional digits", pos)
                # Decimal avoids the interpreter's decimal string length limit.
                yield Token("scalar", start, int(Decimal(raw)))
        elif source.startswith(("==", "!=", "<=", ">="), pos):
            pos += 2
            yield Token(source[start:pos], start)
        elif char in "()[],.<>":
            pos += 1
            yield Token(char, start)
        else:
            raise FilterSyntaxError(f"Unexpected character {char!r}", start)

    yield Token("end", pos)
