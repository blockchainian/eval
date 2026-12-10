"""Turn filter DSL source text into a list of tokens."""

import string

from filter_dsl.errors import FilterSyntaxError
from filter_dsl.nodes import Scalar
from filter_dsl.tokens import Token, TokenKind

_WHITESPACE = frozenset(" \t\n\r")
_DIGITS = frozenset(string.digits)
_IDENTIFIER_START = frozenset(string.ascii_letters + "_")
_IDENTIFIER_PART = _IDENTIFIER_START | _DIGITS
_QUOTES = frozenset("\"'")

_KEYWORDS: dict[str, tuple[TokenKind, Scalar]] = {
    "and": (TokenKind.AND, None),
    "or": (TokenKind.OR, None),
    "not": (TokenKind.NOT, None),
    "in": (TokenKind.IN, None),
    "contains": (TokenKind.CONTAINS, None),
    "true": (TokenKind.TRUE, True),
    "false": (TokenKind.FALSE, False),
    "null": (TokenKind.NULL, None),
}

_TWO_CHAR_OPERATORS = {
    "==": TokenKind.EQ,
    "!=": TokenKind.NE,
    "<=": TokenKind.LE,
    ">=": TokenKind.GE,
}

_ONE_CHAR_OPERATORS = {
    "(": TokenKind.LPAREN,
    ")": TokenKind.RPAREN,
    "[": TokenKind.LBRACKET,
    "]": TokenKind.RBRACKET,
    ",": TokenKind.COMMA,
    ".": TokenKind.DOT,
    "<": TokenKind.LT,
    ">": TokenKind.GT,
}

_ESCAPES = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


def tokenize(source: str) -> list[Token]:
    """Split `source` into tokens, ending with an EOF token at `len(source)`.

    Raises `FilterSyntaxError` at the 0-based offset of the first lexical error.
    """
    tokens: list[Token] = []
    position = 0

    while position < len(source):
        char = source[position]

        if char in _WHITESPACE:
            position += 1
            continue

        token = _read_token(source, position)
        tokens.append(token)
        position += len(token.text)

    tokens.append(Token(TokenKind.EOF, "", len(source)))
    return tokens


def _read_token(source: str, start: int) -> Token:
    """Read the single non-whitespace token that begins at `start`."""
    char = source[start]

    if char in _IDENTIFIER_START:
        return _read_word(source, start)

    if char in _QUOTES:
        return _read_string(source, start)

    if char in _DIGITS or char == "-":
        return _read_number(source, start)

    pair = source[start : start + 2]
    if pair in _TWO_CHAR_OPERATORS:
        return Token(_TWO_CHAR_OPERATORS[pair], pair, start)

    if char in _ONE_CHAR_OPERATORS:
        return Token(_ONE_CHAR_OPERATORS[char], char, start)

    if char in "=!":
        raise FilterSyntaxError(f"unexpected {char!r}; did you mean {char + '='!r}?", start)

    raise FilterSyntaxError(f"unexpected character {char!r}", start)


def _read_word(source: str, start: int) -> Token:
    """Read an identifier or keyword beginning at `start`."""
    end = start + 1
    while end < len(source) and source[end] in _IDENTIFIER_PART:
        end += 1

    text = source[start:end]

    keyword = _KEYWORDS.get(text.lower())
    if keyword is None:
        return Token(TokenKind.IDENTIFIER, text, start)

    kind, value = keyword
    return Token(kind, text, start, value)


def _read_string(source: str, start: int) -> Token:
    """Read a quoted string literal beginning at the quote at `start`."""
    quote = source[start]
    decoded: list[str] = []
    position = start + 1

    while position < len(source):
        char = source[position]

        if char == quote:
            return Token(TokenKind.STRING, source[start : position + 1], start, "".join(decoded))

        if char != "\\":
            decoded.append(char)
            position += 1
            continue

        if position + 1 == len(source):
            break

        escaped = source[position + 1]
        if escaped not in _ESCAPES:
            raise FilterSyntaxError(f"invalid escape sequence \\{escaped}", position)

        decoded.append(_ESCAPES[escaped])
        position += 2

    raise FilterSyntaxError("unterminated string literal", start)


def _read_number(source: str, start: int) -> Token:
    """Read an int or float literal, with optional leading `-`, at `start`."""
    position = start
    if source[position] == "-":
        position += 1

    if position == len(source) or source[position] not in _DIGITS:
        raise FilterSyntaxError("expected a digit after '-'", start)

    position = _skip_digits(source, position)
    is_float = position < len(source) and source[position] == "."

    if is_float:
        dot = position
        position = _skip_digits(source, dot + 1)
        if position == dot + 1:
            raise FilterSyntaxError("expected a digit after the decimal point", dot)

    text = source[start:position]
    value: int | float = float(text) if is_float else int(text)
    return Token(TokenKind.NUMBER, text, start, value)


def _skip_digits(source: str, start: int) -> int:
    """Return the offset just past the run of ASCII digits beginning at `start`."""
    position = start
    while position < len(source) and source[position] in _DIGITS:
        position += 1

    return position
