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


_KEYWORDS = {
    "and": TokenType.AND,
    "or": TokenType.OR,
    "not": TokenType.NOT,
    "in": TokenType.IN,
    "contains": TokenType.CONTAINS,
    "true": TokenType.BOOL,
    "false": TokenType.BOOL,
    "null": TokenType.NULL,
}
_SYMBOLS = {
    "(": TokenType.LPAREN,
    ")": TokenType.RPAREN,
    "[": TokenType.LBRACKET,
    "]": TokenType.RBRACKET,
    ",": TokenType.COMMA,
    ".": TokenType.DOT,
    "==": TokenType.EQ,
    "!=": TokenType.NEQ,
    "<": TokenType.LT,
    "<=": TokenType.LTE,
    ">": TokenType.GT,
    ">=": TokenType.GTE,
}
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}


def _is_identifier_start(character: str) -> bool:
    return character == "_" or character.isascii() and character.isalpha()


def _is_digit(character: str) -> bool:
    return "0" <= character <= "9"


def _scan_string(source: str, start: int) -> tuple[str, int]:
    quote = source[start]
    characters: list[str] = []
    position = start + 1
    while position < len(source):
        character = source[position]
        if character == quote:
            return "".join(characters), position + 1
        if character == "\\":
            if position + 1 == len(source):
                break
            escaped = _ESCAPES.get(source[position + 1])
            if escaped is None:
                raise LexError("Invalid escape sequence", position)
            characters.append(escaped)
            position += 2
        else:
            characters.append(character)
            position += 1
    raise LexError("Unterminated string", start)


def _scan_number(source: str, start: int) -> int:
    position = start + (source[start] == "-")
    if position == len(source) or not _is_digit(source[position]):
        raise LexError("Expected a digit after '-'", start)

    while position < len(source) and _is_digit(source[position]):
        position += 1
    if position < len(source) and source[position] == ".":
        dot = position
        position += 1
        while position < len(source) and _is_digit(source[position]):
            position += 1
        if position == dot + 1:
            raise LexError("Expected a digit after decimal point", dot)
    return position


def tokenize(source: str) -> list[Token]:
    tokens: list[Token] = []
    position = 0
    while position < len(source):
        start = position
        character = source[position]
        position += 1
        if character in " \t\n\r":
            continue
        if _is_identifier_start(character):
            while position < len(source):
                following = source[position]
                if not (_is_identifier_start(following) or _is_digit(following)):
                    break
                position += 1
            spelling = source[start:position]
            normalized = spelling.lower()
            token_type = _KEYWORDS.get(normalized, TokenType.IDENT)
            if token_type in (TokenType.BOOL, TokenType.NULL):
                spelling = normalized
        elif character in "\"'":
            spelling, position = _scan_string(source, start)
            token_type = TokenType.STRING
        elif _is_digit(character) or character == "-":
            position = _scan_number(source, start)
            spelling = source[start:position]
            token_type = TokenType.NUMBER
        else:
            if character in "=!<>" and source[position:position + 1] == "=":
                position += 1
            spelling = source[start:position]
            symbol_type = _SYMBOLS.get(spelling)
            if symbol_type is None:
                raise LexError(f"Unexpected character {character!r}", start)
            token_type = symbol_type
        tokens.append(Token(token_type, spelling, start))

    tokens.append(Token(TokenType.EOF, "", len(source)))
    return tokens
