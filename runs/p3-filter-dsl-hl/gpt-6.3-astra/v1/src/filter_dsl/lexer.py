import re
from collections.abc import Iterator
from dataclasses import dataclass

from .errors import FilterSyntaxError


_KEYWORDS = {"AND", "OR", "NOT", "IN", "CONTAINS", "TRUE", "FALSE", "NULL"}
_IDENTIFIER = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_NUMBER = re.compile(r"-?[0-9]+(?:\.[0-9]+)?")
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}


@dataclass(frozen=True, slots=True)
class Token:
    kind: str
    text: str
    position: int


def _read_string(expression: str, start: int) -> tuple[str, int]:
    quote = expression[start]
    cursor = start + 1
    characters: list[str] = []
    while cursor < len(expression):
        character = expression[cursor]
        if character == quote:
            return "".join(characters), cursor + 1
        if character == "\\":
            cursor += 1
            if cursor == len(expression):
                break
            escape = expression[cursor]
            if escape not in _ESCAPES:
                raise FilterSyntaxError("Invalid escape sequence", cursor - 1)
            character = _ESCAPES[escape]
        characters.append(character)
        cursor += 1

    raise FilterSyntaxError("Unterminated string", len(expression))


def tokenize(expression: str) -> Iterator[Token]:
    cursor = 0
    while cursor < len(expression):
        start = cursor
        character = expression[start]
        if character in " \t\n\r":
            cursor += 1
            continue

        if character in "\"'":
            text, cursor = _read_string(expression, start)
            kind = "STRING"
        elif identifier := _IDENTIFIER.match(expression, start):
            text = identifier.group()
            keyword = text.upper()
            kind = keyword if keyword in _KEYWORDS else "IDENT"
            cursor = identifier.end()
        elif number := _NUMBER.match(expression, start):
            text = number.group()
            kind = "NUMBER"
            cursor = number.end()
            if expression.startswith(".", cursor):
                raise FilterSyntaxError("Unexpected decimal point", cursor)
        elif expression.startswith(("==", "!=", "<=", ">="), start):
            kind = text = expression[start : start + 2]
            cursor += 2
        elif character in "()[],.<>":
            kind = text = character
            cursor += 1
        else:
            raise FilterSyntaxError(f"Unexpected character {character!r}", start)

        yield Token(kind, text, start)

    yield Token("EOF", "", cursor)
