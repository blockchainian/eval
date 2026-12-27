import re
from collections.abc import Iterator
from dataclasses import dataclass

from .errors import FilterSyntaxError

Scalar = str | int | float | bool | None

_WHITESPACE = " \t\n\r"
_KEYWORDS = frozenset({"and", "or", "not", "in", "contains"})
_KEYWORD_LITERALS: dict[str, Scalar] = {"true": True, "false": False, "null": None}
_ESCAPED_CHARS = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}

_IDENTIFIER_PATTERN = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_NUMBER_PATTERN = re.compile(r"-?[0-9]+(\.[0-9]*)?")
_PUNCTUATION_PATTERN = re.compile(r"==|!=|<=|>=|[<>()\[\],.]")


@dataclass(frozen=True)
class Token:
    # "identifier", "literal", "end", or the keyword / punctuation text itself
    kind: str
    offset: int
    literal: Scalar = None
    name: str = ""


def tokenize(expression: str) -> Iterator[Token]:
    """Yield tokens lazily so that the leftmost error is reported first."""
    offset = 0
    while offset < len(expression):
        char = expression[offset]
        if char in _WHITESPACE:
            offset += 1
            continue

        if char in "\"'":
            token, offset = _read_string(expression, offset)
        elif match := _IDENTIFIER_PATTERN.match(expression, offset):
            token = _make_word_token(match.group(), offset)
            offset = match.end()
        elif match := _NUMBER_PATTERN.match(expression, offset):
            token = _make_number_token(match.group(), offset)
            offset = match.end()
        elif match := _PUNCTUATION_PATTERN.match(expression, offset):
            token = Token(match.group(), offset)
            offset = match.end()
        else:
            raise FilterSyntaxError(f"unexpected character {char!r}", offset)
        yield token

    yield Token("end", len(expression))


def _make_word_token(word: str, offset: int) -> Token:
    keyword = word.lower()
    if keyword in _KEYWORDS:
        return Token(keyword, offset)
    if keyword in _KEYWORD_LITERALS:
        return Token("literal", offset, literal=_KEYWORD_LITERALS[keyword])
    return Token("identifier", offset, name=word)


def _make_number_token(text: str, offset: int) -> Token:
    if text.endswith("."):
        raise FilterSyntaxError("expected digits after '.'", offset + len(text) - 1)

    try:
        number = float(text) if "." in text else int(text)
    except ValueError:
        # int() rejects literals longer than the interpreter's digit limit
        raise FilterSyntaxError("numeric literal is too long", offset) from None
    return Token("literal", offset, literal=number)


def _read_string(expression: str, start_offset: int) -> tuple[Token, int]:
    quote = expression[start_offset]
    chars: list[str] = []
    offset = start_offset + 1

    while offset < len(expression):
        char = expression[offset]
        if char == quote:
            return Token("literal", start_offset, literal="".join(chars)), offset + 1

        if char == "\\":
            if offset + 1 == len(expression):
                break
            escaped_char = expression[offset + 1]
            if escaped_char not in _ESCAPED_CHARS:
                raise FilterSyntaxError("invalid escape sequence", offset)
            chars.append(_ESCAPED_CHARS[escaped_char])
            offset += 2
        else:
            chars.append(char)
            offset += 1

    raise FilterSyntaxError("unterminated string", len(expression))
