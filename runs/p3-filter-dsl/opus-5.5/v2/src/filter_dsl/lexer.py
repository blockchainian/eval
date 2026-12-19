"""Hand-written lexer for the filter DSL."""

from dataclasses import dataclass
from enum import Enum

from .errors import LexError


class TokenType(Enum):
    IDENT = "IDENT"
    STRING = "STRING"
    NUMBER = "NUMBER"
    BOOL = "BOOL"
    NULL = "NULL"
    LPAREN = "LPAREN"
    RPAREN = "RPAREN"
    LBRACKET = "LBRACKET"
    RBRACKET = "RBRACKET"
    COMMA = "COMMA"
    DOT = "DOT"
    EQ = "EQ"
    NEQ = "NEQ"
    LT = "LT"
    LTE = "LTE"
    GT = "GT"
    GTE = "GTE"
    AND = "AND"
    OR = "OR"
    NOT = "NOT"
    IN = "IN"
    CONTAINS = "CONTAINS"
    EOF = "EOF"


@dataclass(frozen=True)
class Token:
    type: TokenType
    value: str
    position: int


_WHITESPACE = frozenset(" \t\n\r")
_DIGITS = frozenset("0123456789")
_QUOTES = frozenset("\"'")

_TWO_CHAR_OPERATORS: dict[str, TokenType] = {
    "==": TokenType.EQ,
    "!=": TokenType.NEQ,
    "<=": TokenType.LTE,
    ">=": TokenType.GTE,
}

_ONE_CHAR_OPERATORS: dict[str, TokenType] = {
    "(": TokenType.LPAREN,
    ")": TokenType.RPAREN,
    "[": TokenType.LBRACKET,
    "]": TokenType.RBRACKET,
    ",": TokenType.COMMA,
    ".": TokenType.DOT,
    "<": TokenType.LT,
    ">": TokenType.GT,
}

_KEYWORDS: dict[str, TokenType] = {
    "and": TokenType.AND,
    "or": TokenType.OR,
    "not": TokenType.NOT,
    "in": TokenType.IN,
    "contains": TokenType.CONTAINS,
    "true": TokenType.BOOL,
    "false": TokenType.BOOL,
    "null": TokenType.NULL,
}

_NORMALIZED_KEYWORDS = frozenset({TokenType.BOOL, TokenType.NULL})

_ESCAPES: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}


def tokenize(source: str) -> list[Token]:
    """Split `source` into tokens, ending with an EOF token."""
    tokens: list[Token] = []
    index = 0

    while index < len(source):
        char = source[index]

        if char in _WHITESPACE:
            index += 1
            continue

        if _is_ident_start(char):
            token, index = _scan_identifier(source, index)
        elif char in _QUOTES:
            token, index = _scan_string(source, index)
        elif char in _DIGITS or char == "-":
            token, index = _scan_number(source, index)
        elif source[index : index + 2] in _TWO_CHAR_OPERATORS:
            lexeme = source[index : index + 2]
            token = Token(_TWO_CHAR_OPERATORS[lexeme], lexeme, index)
            index += 2
        elif char in _ONE_CHAR_OPERATORS:
            token = Token(_ONE_CHAR_OPERATORS[char], char, index)
            index += 1
        else:
            raise LexError(f"Unexpected character {char!r}", index)

        tokens.append(token)

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens


def _is_ident_start(char: str) -> bool:
    return char.isascii() and (char.isalpha() or char == "_")


def _is_ident_part(char: str) -> bool:
    return char.isascii() and (char.isalnum() or char == "_")


def _scan_identifier(source: str, start: int) -> tuple[Token, int]:
    end = start + 1
    while end < len(source) and _is_ident_part(source[end]):
        end += 1

    lexeme = source[start:end]
    token_type = _KEYWORDS.get(lexeme.lower(), TokenType.IDENT)
    value = lexeme.lower() if token_type in _NORMALIZED_KEYWORDS else lexeme
    return Token(token_type, value, start), end


def _scan_string(source: str, start: int) -> tuple[Token, int]:
    quote = source[start]
    chars: list[str] = []
    index = start + 1

    while index < len(source):
        char = source[index]

        if char == quote:
            return Token(TokenType.STRING, "".join(chars), start), index + 1

        if char == "\\":
            if index + 1 >= len(source):
                break
            escaped = source[index + 1]
            if escaped not in _ESCAPES:
                raise LexError(f"Invalid escape sequence '\\{escaped}'", index)
            chars.append(_ESCAPES[escaped])
            index += 2
            continue

        chars.append(char)
        index += 1

    raise LexError("Unterminated string", start)


def _scan_number(source: str, start: int) -> tuple[Token, int]:
    index = start + 1 if source[start] == "-" else start
    digits_start = index
    index = _skip_digits(source, index)
    if index == digits_start:
        raise LexError("Expected digit after '-'", start)

    if index < len(source) and source[index] == ".":
        fraction_start = index + 1
        index = _skip_digits(source, fraction_start)
        if index == fraction_start:
            raise LexError("Expected digit after decimal point", fraction_start - 1)

    return Token(TokenType.NUMBER, source[start:index], start), index


def _skip_digits(source: str, index: int) -> int:
    while index < len(source) and source[index] in _DIGITS:
        index += 1
    return index
