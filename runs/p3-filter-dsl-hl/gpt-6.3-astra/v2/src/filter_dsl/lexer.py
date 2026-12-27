import re
from collections.abc import Iterator
from dataclasses import dataclass
from decimal import Decimal

from .errors import FilterSyntaxError


@dataclass(frozen=True, slots=True)
class Token:
    kind: str
    literal: str | int | float | bool | None
    offset: int


_KEYWORDS = {"AND", "OR", "NOT", "IN", "CONTAINS", "TRUE", "FALSE", "NULL"}
_KEYWORD_LITERALS = {"TRUE": True, "FALSE": False, "NULL": None}
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}
_TOKEN_PATTERN = re.compile(
    r"(?P<space>[ \t\n\r]+)"
    r"|(?P<word>[A-Za-z_][A-Za-z0-9_]*)"
    r"|(?P<number>-?[0-9]+(?:\.[0-9]*)?)"
    r"""|(?P<quote>['"])"""
    r"|(?P<symbol>==|!=|<=|>=|[<>()\[\],.])"
)


def _read_string(expression: str, start: int) -> tuple[str, int]:
    quote = expression[start]
    chars: list[str] = []
    pos = start + 1
    while pos < len(expression):
        char = expression[pos]
        if char == quote:
            return "".join(chars), pos + 1
        if char == "\\":
            if pos + 1 == len(expression):
                raise FilterSyntaxError("Unterminated string escape", len(expression))
            if expression[pos + 1] not in _ESCAPES:
                raise FilterSyntaxError("Invalid string escape", pos)
            pos += 1
            char = _ESCAPES[expression[pos]]
        chars.append(char)
        pos += 1

    raise FilterSyntaxError("Unterminated string", pos)


def _parse_number(lexeme: str, start: int) -> int | float:
    if lexeme.endswith("."):
        raise FilterSyntaxError("Expected a fractional digit", start + len(lexeme) - 1)
    if "." in lexeme:
        return float(lexeme)
    try:
        return int(lexeme)
    except ValueError:
        # Decimal accepts validated digits beyond Python's int string limit.
        return int(Decimal(lexeme))


def tokenize_filter(expression: str) -> Iterator[Token]:
    pos = 0
    while pos < len(expression):
        match = _TOKEN_PATTERN.match(expression, pos)
        if match is None:
            raise FilterSyntaxError(f"Unexpected character {expression[pos]!r}", pos)

        start = pos
        pos = match.end()
        if match.lastgroup == "space":
            continue

        lexeme = match.group()
        if match.lastgroup == "word":
            keyword = lexeme.upper()
            if keyword in _KEYWORDS:
                yield Token(keyword, _KEYWORD_LITERALS.get(keyword), start)
            else:
                yield Token("IDENT", lexeme, start)
        elif match.lastgroup == "number":
            yield Token("NUMBER", _parse_number(lexeme, start), start)
        elif match.lastgroup == "quote":
            literal, pos = _read_string(expression, start)
            yield Token("STRING", literal, start)
        else:
            yield Token(lexeme, None, start)

    yield Token("EOF", None, pos)
