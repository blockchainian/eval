import re
from collections.abc import Iterator
from dataclasses import dataclass

from .errors import FilterSyntaxError

Scalar = str | int | float | bool | None

_IDENTIFIER = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_NUMBER = re.compile(r"-?[0-9]+(?:\.[0-9]+)?")
_KEYWORDS = {"and", "or", "not", "in", "contains"}
_CONSTANTS: dict[str, Scalar] = {"true": True, "false": False, "null": None}
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}


@dataclass(frozen=True, slots=True)
class Token:
    kind: str
    offset: int
    literal: Scalar = None


def _read_string(expression: str, start: int) -> tuple[str, int]:
    quote = expression[start]
    characters: list[str] = []
    offset = start + 1
    while offset < len(expression):
        character = expression[offset]
        if character == quote:
            return "".join(characters), offset + 1
        if character == "\\":
            escape_start = offset
            offset += 1
            if offset == len(expression):
                break
            escaped = _ESCAPES.get(expression[offset])
            if escaped is None:
                raise FilterSyntaxError("Invalid string escape", escape_start)
            character = escaped
        characters.append(character)
        offset += 1
    raise FilterSyntaxError("Unterminated string", len(expression))


def _read_integer(literal: str) -> int:
    try:
        return int(literal)
    except ValueError:
        # Python limits decimal conversion length. Convert bounded chunks
        # without changing the process-wide limit.
        negative = literal.startswith("-")
        digits = literal[1:] if negative else literal
        integer = 0
        for start in range(0, len(digits), 600):
            chunk = digits[start:start + 600]
            integer = integer * 10 ** len(chunk) + int(chunk)
        return -integer if negative else integer


def scan_tokens(expression: str) -> Iterator[Token]:
    offset = 0
    while offset < len(expression):
        character = expression[offset]
        if character in " \t\n\r":
            offset += 1
            continue

        start = offset
        identifier = _IDENTIFIER.match(expression, start)
        if identifier:
            spelling = identifier[0]
            keyword = spelling.lower()
            if keyword in _CONSTANTS:
                yield Token("scalar", start, _CONSTANTS[keyword])
            elif keyword in _KEYWORDS:
                yield Token(keyword, start)
            else:
                yield Token("identifier", start, spelling)
            offset = identifier.end()
        elif character in "'\"":
            literal, offset = _read_string(expression, start)
            yield Token("scalar", start, literal)
        elif character in "-0123456789":
            number = _NUMBER.match(expression, start)
            if number is None:
                raise FilterSyntaxError("Expected a digit after '-'", start)
            offset = number.end()
            if expression[offset:offset + 1] == "." and "." not in number[0]:
                raise FilterSyntaxError("Expected digits after decimal point", offset)
            numeric_literal = float(number[0]) if "." in number[0] else _read_integer(number[0])
            yield Token("scalar", start, numeric_literal)
        elif character in "=!<>":
            offset += 1
            if expression[offset:offset + 1] == "=":
                offset += 1
            elif character in "=!":
                raise FilterSyntaxError(f"Expected '=' after {character!r}", start)
            yield Token(expression[start:offset], start)
        elif character in "()[].,":
            yield Token(character, start)
            offset += 1
        else:
            raise FilterSyntaxError(f"Unexpected character {character!r}", start)

    yield Token("end", len(expression))
