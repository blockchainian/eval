"""Tokenizer turning a filter expression into a list of tokens."""

import string
from dataclasses import dataclass
from enum import Enum

from .errors import FilterSyntaxError

Scalar = str | int | float | bool | None


class TokenKind(Enum):
    IDENTIFIER = "identifier"
    STRING = "string"
    NUMBER = "number"
    TRUE = "true"
    FALSE = "false"
    NULL = "null"
    AND = "AND"
    OR = "OR"
    NOT = "NOT"
    IN = "IN"
    CONTAINS = "CONTAINS"
    LPAREN = "("
    RPAREN = ")"
    LBRACKET = "["
    RBRACKET = "]"
    COMMA = ","
    DOT = "."
    EQ = "=="
    NE = "!="
    LT = "<"
    LE = "<="
    GT = ">"
    GE = ">="
    END = "end of input"


@dataclass(frozen=True, slots=True)
class Token:
    kind: TokenKind
    position: int
    value: Scalar = None


KEYWORDS: dict[str, TokenKind] = {
    kind.value.lower(): kind
    for kind in (
        TokenKind.AND,
        TokenKind.OR,
        TokenKind.NOT,
        TokenKind.IN,
        TokenKind.CONTAINS,
        TokenKind.TRUE,
        TokenKind.FALSE,
        TokenKind.NULL,
    )
}

KEYWORD_VALUES: dict[TokenKind, Scalar] = {
    TokenKind.TRUE: True,
    TokenKind.FALSE: False,
}

# Two-character symbols come first so that "<=" wins over "<".
PUNCTUATION: dict[str, TokenKind] = {
    kind.value: kind
    for kind in (
        TokenKind.EQ,
        TokenKind.NE,
        TokenKind.LE,
        TokenKind.GE,
        TokenKind.LT,
        TokenKind.GT,
        TokenKind.LPAREN,
        TokenKind.RPAREN,
        TokenKind.LBRACKET,
        TokenKind.RBRACKET,
        TokenKind.COMMA,
        TokenKind.DOT,
    )
}

ESCAPES: dict[str, str] = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}

WHITESPACE = frozenset(" \t\n\r")
DIGITS = frozenset(string.digits)
IDENTIFIER_START = frozenset(string.ascii_letters + "_")
IDENTIFIER_PART = IDENTIFIER_START | DIGITS


class Lexer:
    """Single-use scanner over one expression string."""

    def __init__(self, text: str) -> None:
        self.text = text
        self.index = 0

    def peek(self, offset: int = 0) -> str:
        index = self.index + offset
        return self.text[index] if index < len(self.text) else ""

    def tokenize(self) -> list[Token]:
        tokens: list[Token] = []
        while True:
            self.skip_whitespace()
            token = self.read_token()
            tokens.append(token)
            if token.kind is TokenKind.END:
                return tokens

    def skip_whitespace(self) -> None:
        while self.peek() in WHITESPACE:
            self.index += 1

    def read_token(self) -> Token:
        start = self.index
        char = self.peek()

        if not char:
            return Token(TokenKind.END, start)
        if char in "\"'":
            return self.read_string()
        if char in DIGITS or char == "-":
            return self.read_number()
        if char in IDENTIFIER_START:
            return self.read_word()

        for symbol, kind in PUNCTUATION.items():
            if self.text.startswith(symbol, start):
                self.index += len(symbol)
                return Token(kind, start)

        raise FilterSyntaxError(f"unexpected character {char!r}", start)

    def read_string(self) -> Token:
        start = self.index
        quote = self.peek()
        self.index += 1
        chars: list[str] = []
        while True:
            char = self.peek()
            if not char:
                raise FilterSyntaxError("unterminated string literal", start)
            if char == quote:
                self.index += 1
                return Token(TokenKind.STRING, start, "".join(chars))
            if char == "\\":
                escaped = self.peek(1)
                if not escaped:
                    raise FilterSyntaxError("unterminated string literal", start)
                if escaped not in ESCAPES:
                    raise FilterSyntaxError(f"invalid escape sequence '\\{escaped}'", self.index)
                chars.append(ESCAPES[escaped])
                self.index += 2
                continue
            chars.append(char)
            self.index += 1

    def read_number(self) -> Token:
        start = self.index
        if self.peek() == "-":
            self.index += 1
            if self.peek() not in DIGITS:
                raise FilterSyntaxError("expected digit after '-'", start)
        self.read_digits()

        if self.peek() != ".":
            return Token(TokenKind.NUMBER, start, int(self.text[start : self.index]))

        dot = self.index
        self.index += 1
        if self.peek() not in DIGITS:
            raise FilterSyntaxError("expected digit after decimal point", dot)
        self.read_digits()
        return Token(TokenKind.NUMBER, start, float(self.text[start : self.index]))

    def read_digits(self) -> None:
        while self.peek() in DIGITS:
            self.index += 1

    def read_word(self) -> Token:
        start = self.index
        while self.peek() in IDENTIFIER_PART:
            self.index += 1
        word = self.text[start : self.index]
        kind = KEYWORDS.get(word.lower())
        if kind is None:
            return Token(TokenKind.IDENTIFIER, start, word)
        return Token(kind, start, KEYWORD_VALUES.get(kind))


def tokenize(text: str) -> list[Token]:
    """Split ``text`` into tokens, ending with a ``TokenKind.END`` token."""
    return Lexer(text).tokenize()
