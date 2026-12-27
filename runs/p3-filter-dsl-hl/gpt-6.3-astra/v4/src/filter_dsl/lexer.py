import re
from collections.abc import Iterator
from dataclasses import dataclass
from decimal import Decimal

from .errors import FilterSyntaxError
from .types import Scalar


@dataclass(frozen=True, slots=True)
class Token:
    kind: str
    value: Scalar
    offset: int


_TOKEN = re.compile(
    r"(?P<space>[ \t\n\r]+)"
    r"|(?P<word>[A-Za-z_][A-Za-z0-9_]*)"
    r"|(?P<number>-?[0-9]+(?:\.[0-9]*)?)"
    r"""|(?P<quote>['"])"""
    r"|(?P<symbol>==|!=|<=|>=|[<>()\[\],.])"
)
_KEYWORDS = {"AND", "OR", "NOT", "IN", "CONTAINS"}
_LITERALS = {"TRUE": True, "FALSE": False, "NULL": None}
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}


def tokenize(expression: str) -> Iterator[Token]:
    cursor = 0
    while cursor < len(expression):
        start = cursor
        match = _TOKEN.match(expression, start)
        if match is None:
            raise FilterSyntaxError(f"Unexpected character {expression[start]!r}", start)

        cursor = match.end()
        if match.lastgroup == "space":
            continue

        text = match.group()
        if match.lastgroup == "word":
            keyword = text.upper()
            if keyword in _LITERALS:
                yield Token("SCALAR", _LITERALS[keyword], start)
            elif keyword in _KEYWORDS:
                yield Token(keyword, keyword, start)
            else:
                yield Token("IDENT", text, start)
        elif match.lastgroup == "number":
            if text.endswith("."):
                raise FilterSyntaxError("Expected fractional digits", cursor - 1)
            # Decimal preserves all digits beyond Python's int(str) length limit.
            number = float(text) if "." in text else int(Decimal(text))
            yield Token("SCALAR", number, start)
        elif match.lastgroup == "quote":
            literal, cursor = _read_string(expression, start)
            yield Token("SCALAR", literal, start)
        else:
            yield Token(text, text, start)

    yield Token("EOF", None, cursor)


def _read_string(expression: str, start: int) -> tuple[str, int]:
    quote = expression[start]
    characters: list[str] = []
    cursor = start + 1
    while cursor < len(expression):
        char = expression[cursor]
        if char == quote:
            return "".join(characters), cursor + 1
        if char == "\\":
            cursor += 1
            if cursor == len(expression) or expression[cursor] not in _ESCAPES:
                raise FilterSyntaxError("Invalid escape sequence", cursor - 1)
            char = _ESCAPES[expression[cursor]]
        characters.append(char)
        cursor += 1

    raise FilterSyntaxError("Unterminated string", start)
