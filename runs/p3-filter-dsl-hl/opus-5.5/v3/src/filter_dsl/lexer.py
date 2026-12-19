"""Tokenizer turning filter source text into a list of tokens."""

from dataclasses import dataclass
from enum import Enum, auto

from .errors import FilterSyntaxError
from .nodes import Scalar


class TokenKind(Enum):
    IDENTIFIER = auto()
    STRING = auto()
    NUMBER = auto()
    TRUE = auto()
    FALSE = auto()
    NULL = auto()
    AND = auto()
    OR = auto()
    NOT = auto()
    IN = auto()
    CONTAINS = auto()
    LPAREN = auto()
    RPAREN = auto()
    LBRACKET = auto()
    RBRACKET = auto()
    COMMA = auto()
    DOT = auto()
    EQ = auto()
    NE = auto()
    LT = auto()
    LE = auto()
    GT = auto()
    GE = auto()
    EOF = auto()


@dataclass(frozen=True, slots=True)
class Token:
    kind: TokenKind
    position: int
    value: Scalar = None


KEYWORDS: dict[str, TokenKind] = {
    "and": TokenKind.AND,
    "or": TokenKind.OR,
    "not": TokenKind.NOT,
    "in": TokenKind.IN,
    "contains": TokenKind.CONTAINS,
    "true": TokenKind.TRUE,
    "false": TokenKind.FALSE,
    "null": TokenKind.NULL,
}

_WHITESPACE = frozenset(" \t\n\r")

_PUNCTUATION: dict[str, TokenKind] = {
    "(": TokenKind.LPAREN,
    ")": TokenKind.RPAREN,
    "[": TokenKind.LBRACKET,
    "]": TokenKind.RBRACKET,
    ",": TokenKind.COMMA,
    ".": TokenKind.DOT,
}

_TWO_CHAR_OPERATORS: dict[str, TokenKind] = {
    "==": TokenKind.EQ,
    "!=": TokenKind.NE,
    "<=": TokenKind.LE,
    ">=": TokenKind.GE,
}

_ONE_CHAR_OPERATORS: dict[str, TokenKind] = {
    "<": TokenKind.LT,
    ">": TokenKind.GT,
}

_ESCAPES: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


def _is_ascii_digit(char: str) -> bool:
    return "0" <= char <= "9"


def _is_identifier_start(char: str) -> bool:
    return char == "_" or "a" <= char <= "z" or "A" <= char <= "Z"


def _is_identifier_part(char: str) -> bool:
    return _is_identifier_start(char) or _is_ascii_digit(char)


class _Lexer:
    def __init__(self, source: str) -> None:
        self._source = source
        self._index = 0

    def tokenize(self) -> list[Token]:
        tokens: list[Token] = []
        while True:
            self._skip_whitespace()
            if self._index >= len(self._source):
                tokens.append(Token(TokenKind.EOF, len(self._source)))
                return tokens
            tokens.append(self._read_token())

    def _peek(self, offset: int = 0) -> str:
        index = self._index + offset
        if index < len(self._source):
            return self._source[index]
        return ""

    def _skip_whitespace(self) -> None:
        while self._peek() in _WHITESPACE:
            self._index += 1

    def _read_token(self) -> Token:
        start = self._index
        char = self._peek()

        pair = char + self._peek(1)
        if pair in _TWO_CHAR_OPERATORS:
            self._index += 2
            return Token(_TWO_CHAR_OPERATORS[pair], start)
        if char in _ONE_CHAR_OPERATORS:
            self._index += 1
            return Token(_ONE_CHAR_OPERATORS[char], start)
        if char in _PUNCTUATION:
            self._index += 1
            return Token(_PUNCTUATION[char], start)

        if char in ("'", '"'):
            return self._read_string()
        if char == "-" or _is_ascii_digit(char):
            return self._read_number()
        if _is_identifier_start(char):
            return self._read_word()

        raise FilterSyntaxError(f"Unexpected character {char!r}", start)

    def _read_string(self) -> Token:
        start = self._index
        quote = self._peek()
        self._index += 1

        chars: list[str] = []
        while True:
            char = self._peek()
            if char == "":
                raise FilterSyntaxError("Unterminated string literal", start)
            if char == quote:
                self._index += 1
                return Token(TokenKind.STRING, start, "".join(chars))
            if char == "\\":
                escaped = self._peek(1)
                if escaped == "":
                    raise FilterSyntaxError("Unterminated string literal", start)
                if escaped not in _ESCAPES:
                    raise FilterSyntaxError(
                        f"Invalid escape sequence '\\{escaped}'", self._index
                    )
                chars.append(_ESCAPES[escaped])
                self._index += 2
                continue
            chars.append(char)
            self._index += 1

    def _read_number(self) -> Token:
        start = self._index
        if self._peek() == "-":
            self._index += 1
            if not _is_ascii_digit(self._peek()):
                raise FilterSyntaxError("Expected digit after '-'", start)

        self._consume_digits()

        if self._peek() != ".":
            return Token(TokenKind.NUMBER, start, int(self._source[start : self._index]))

        dot = self._index
        self._index += 1
        if not _is_ascii_digit(self._peek()):
            raise FilterSyntaxError("Expected digit after decimal point", dot)
        self._consume_digits()
        return Token(TokenKind.NUMBER, start, float(self._source[start : self._index]))

    def _consume_digits(self) -> None:
        while _is_ascii_digit(self._peek()):
            self._index += 1

    def _read_word(self) -> Token:
        start = self._index
        while _is_identifier_part(self._peek()):
            self._index += 1

        word = self._source[start : self._index]
        kind = KEYWORDS.get(word.lower())
        if kind is None:
            return Token(TokenKind.IDENTIFIER, start, word)
        if kind is TokenKind.TRUE:
            return Token(kind, start, True)
        if kind is TokenKind.FALSE:
            return Token(kind, start, False)
        return Token(kind, start)


def tokenize(source: str) -> list[Token]:
    """Split source text into tokens, ending with an EOF token at len(source)."""
    return _Lexer(source).tokenize()
