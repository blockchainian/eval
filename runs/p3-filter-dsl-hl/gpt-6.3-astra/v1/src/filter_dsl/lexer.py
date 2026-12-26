import re
from collections.abc import Iterator
from dataclasses import dataclass
from decimal import Decimal

from .errors import FilterSyntaxError


@dataclass(frozen=True, slots=True)
class Token:
    kind: str
    value: str | int | float | bool | None
    offset: int


_KEYWORDS = {"AND", "OR", "NOT", "IN", "CONTAINS", "TRUE", "FALSE", "NULL"}
_LITERALS = {"TRUE": True, "FALSE": False, "NULL": None}
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}
_IDENTIFIER = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_NUMBER = re.compile(r"-?[0-9]+(?:\.[0-9]+)?")
_SYMBOL = re.compile(r"==|!=|<=|>=|[<>()\[\],.]")


def _read_string(expression: str, start: int) -> tuple[str, int]:
    quote = expression[start]
    offset = start + 1
    characters: list[str] = []
    while offset < len(expression):
        char = expression[offset]
        if char == quote:
            return "".join(characters), offset + 1
        if char == "\\":
            offset += 1
            if offset == len(expression):
                raise FilterSyntaxError("Incomplete escape sequence", offset)
            escape = expression[offset]
            if escape not in _ESCAPES:
                raise FilterSyntaxError("Invalid escape sequence", offset - 1)
            char = _ESCAPES[escape]
        characters.append(char)
        offset += 1
    raise FilterSyntaxError("Unterminated string", offset)


def _parse_number(literal: str) -> int | float:
    if "." in literal:
        return float(literal)
    try:
        return int(literal)
    except ValueError:
        # The lexer already validated the digits. Python caps direct str-to-int conversion.
        return int(Decimal(literal))


def tokenize(expression: str) -> Iterator[Token]:
    offset = 0
    while offset < len(expression):
        start = offset
        char = expression[start]
        if char in " \t\n\r":
            offset += 1
        elif char in "\"'":
            literal, offset = _read_string(expression, start)
            yield Token("STRING", literal, start)
        elif identifier := _IDENTIFIER.match(expression, start):
            word = identifier.group()
            keyword = word.upper()
            if keyword in _KEYWORDS:
                yield Token(keyword, _LITERALS.get(keyword, word), start)
            else:
                yield Token("IDENT", word, start)
            offset = identifier.end()
        elif number := _NUMBER.match(expression, start):
            offset = number.end()
            if expression.startswith(".", offset):
                raise FilterSyntaxError("Unexpected decimal point", offset)
            yield Token("NUMBER", _parse_number(number.group()), start)
        elif symbol := _SYMBOL.match(expression, start):
            yield Token(symbol.group(), symbol.group(), start)
            offset = symbol.end()
        else:
            raise FilterSyntaxError(f"Unexpected character {char!r}", start)

    yield Token("EOF", None, offset)
