import re
from collections.abc import Iterator
from dataclasses import dataclass
from decimal import Decimal

from .errors import FilterSyntaxError

Scalar = str | int | float | bool | None

_WORDS = {"and", "or", "not", "in", "contains"}
_LITERALS = {"true": True, "false": False, "null": None}
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}
_TOKEN = re.compile(
    r"(?P<space>[ \t\n\r]+)|(?P<name>[A-Za-z_][A-Za-z_0-9]*)"
    r"|(?P<number>-?[0-9]+(?:\.[0-9]*)?)|(?P<quote>['\"])"
    r"|[=!<>]=|[<>()\[\],.]"
)


@dataclass(frozen=True, slots=True)
class Token:
    kind: str
    position: int
    value: Scalar = None


def _read_string(source: str, start: int) -> tuple[str, int]:
    chars: list[str] = []
    i = start + 1
    while i < len(source):
        char = source[i]
        if char == source[start]:
            return "".join(chars), i + 1

        if char == "\\":
            i += 1
            if i == len(source):
                raise FilterSyntaxError("Incomplete escape", i)
            if source[i] not in _ESCAPES:
                raise FilterSyntaxError("Invalid escape", i - 1)
            char = _ESCAPES[source[i]]

        chars.append(char)
        i += 1

    raise FilterSyntaxError("Unterminated string", i)


def _parse_number(raw: str, start: int) -> int | float:
    if raw.endswith("."):
        raise FilterSyntaxError("Expected fractional digits", start + len(raw) - 1)
    if "." in raw:
        return float(raw)

    try:
        return int(raw)
    except ValueError:
        # Python limits decimal string conversion even for valid long integers.
        return int(Decimal(raw))


def tokenize(source: str) -> Iterator[Token]:
    i = 0
    while i < len(source):
        result = _TOKEN.match(source, i)
        if not result:
            raise FilterSyntaxError(f"Unexpected character {source[i]!r}", i)

        start, i = result.span()
        raw = result.group()
        match result.lastgroup:
            case "space":
                continue
            case "name":
                word = raw.lower()
                if word in _LITERALS:
                    yield Token("literal", start, _LITERALS[word])
                elif word in _WORDS:
                    yield Token(word, start)
                else:
                    yield Token("identifier", start, raw)
            case "number":
                yield Token("literal", start, _parse_number(raw, start))
            case "quote":
                value, i = _read_string(source, start)
                yield Token("literal", start, value)
            case _:
                yield Token(raw, start)

    yield Token("end", i)
