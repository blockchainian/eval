from __future__ import annotations

from dataclasses import dataclass
from enum import Enum

from filter_dsl.errors import LexError


class TokenType(Enum):
    """Token kinds produced by the filter DSL lexer."""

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
    """A single lexical token with its 0-based start offset in source."""

    type: TokenType
    value: str
    position: int


def tokenize(source: str) -> list[Token]:
    """Scan filter DSL source text into a list of tokens ending with EOF."""
    tokens: list[Token] = []
    source_len = len(source)
    pos = 0

    while pos < source_len:
        ch = source[pos]

        if ch in _WHITESPACE_CHARS:
            pos += 1
            continue

        # Single-character punctuation
        single_token_type = _SINGLE_CHAR_TOKENS.get(ch)
        if single_token_type is not None:
            tokens.append(Token(single_token_type, ch, pos))
            pos += 1
            continue

        # Comparison operators
        if ch in _OPERATOR_START_CHARS:
            token, pos = _scan_operator(source, pos, source_len)
            tokens.append(token)
            continue

        # Quoted strings
        if ch == '"' or ch == "'":
            token, pos = _scan_string(source, pos, source_len)
            tokens.append(token)
            continue

        # Numbers (positive or negative)
        if _is_ascii_digit(ch) or ch == "-":
            token, pos = _scan_number(source, pos, source_len)
            tokens.append(token)
            continue

        # Identifiers and keywords
        if _is_ident_start(ch):
            token, pos = _scan_identifier_or_keyword(source, pos, source_len)
            tokens.append(token)
            continue

        raise LexError(f"Unexpected character {ch!r}", pos)

    tokens.append(Token(TokenType.EOF, "", source_len))
    return tokens


_WHITESPACE_CHARS: frozenset[str] = frozenset({" ", "\t", "\n", "\r"})

_SINGLE_CHAR_TOKENS: dict[str, TokenType] = {
    "(": TokenType.LPAREN,
    ")": TokenType.RPAREN,
    "[": TokenType.LBRACKET,
    "]": TokenType.RBRACKET,
    ",": TokenType.COMMA,
    ".": TokenType.DOT,
}

_OPERATOR_START_CHARS: frozenset[str] = frozenset({"=", "!", "<", ">"})

_STRING_ESCAPES: dict[str, str] = {
    "\\": "\\",
    '"': '"',
    "'": "'",
    "n": "\n",
    "t": "\t",
}

_KEYWORD_TOKENS: dict[str, tuple[TokenType, str | None]] = {
    "and": (TokenType.AND, None),
    "or": (TokenType.OR, None),
    "not": (TokenType.NOT, None),
    "in": (TokenType.IN, None),
    "contains": (TokenType.CONTAINS, None),
    "true": (TokenType.BOOL, "true"),
    "false": (TokenType.BOOL, "false"),
    "null": (TokenType.NULL, "null"),
}


def _is_ascii_digit(ch: str) -> bool:
    return "0" <= ch <= "9"


def _is_ident_start(ch: str) -> bool:
    return ("a" <= ch <= "z") or ("A" <= ch <= "Z") or ch == "_"


def _is_ident_continue(ch: str) -> bool:
    return _is_ident_start(ch) or _is_ascii_digit(ch)


def _scan_operator(source: str, start_pos: int, source_len: int) -> tuple[Token, int]:
    ch = source[start_pos]
    next_pos = start_pos + 1
    has_equals = next_pos < source_len and source[next_pos] == "="

    if ch == "=":
        if has_equals:
            return Token(TokenType.EQ, "==", start_pos), start_pos + 2
        raise LexError("Unexpected character '='", start_pos)

    if ch == "!":
        if has_equals:
            return Token(TokenType.NEQ, "!=", start_pos), start_pos + 2
        raise LexError("Unexpected character '!'", start_pos)

    if ch == "<":
        if has_equals:
            return Token(TokenType.LTE, "<=", start_pos), start_pos + 2
        return Token(TokenType.LT, "<", start_pos), next_pos

    if has_equals:
        return Token(TokenType.GTE, ">=", start_pos), start_pos + 2
    return Token(TokenType.GT, ">", start_pos), next_pos


def _scan_string(source: str, start_pos: int, source_len: int) -> tuple[Token, int]:
    quote_char = source[start_pos]
    pos = start_pos + 1
    chars: list[str] = []

    while pos < source_len:
        ch = source[pos]

        if ch == quote_char:
            return Token(TokenType.STRING, "".join(chars), start_pos), pos + 1

        if ch == "\\":
            escape_pos = pos
            pos += 1
            if pos >= source_len:
                raise LexError("Unterminated string literal", start_pos)

            escaped = _STRING_ESCAPES.get(source[pos])
            if escaped is None:
                raise LexError(f"Invalid escape sequence '\\{source[pos]}'", escape_pos)

            chars.append(escaped)
            pos += 1
            continue

        chars.append(ch)
        pos += 1

    raise LexError("Unterminated string literal", start_pos)


def _scan_number(source: str, start_pos: int, source_len: int) -> tuple[Token, int]:
    pos = start_pos

    if source[pos] == "-":
        pos += 1
        if pos >= source_len or not _is_ascii_digit(source[pos]):
            raise LexError("Expected digit after '-'", start_pos)

    while pos < source_len and _is_ascii_digit(source[pos]):
        pos += 1

    if pos < source_len and source[pos] == ".":
        dot_pos = pos
        pos += 1
        if pos >= source_len or not _is_ascii_digit(source[pos]):
            raise LexError("Expected digit after '.' in number", dot_pos)

        while pos < source_len and _is_ascii_digit(source[pos]):
            pos += 1

    return Token(TokenType.NUMBER, source[start_pos:pos], start_pos), pos


def _scan_identifier_or_keyword(
    source: str,
    start_pos: int,
    source_len: int,
) -> tuple[Token, int]:
    pos = start_pos + 1
    while pos < source_len and _is_ident_continue(source[pos]):
        pos += 1

    raw_text = source[start_pos:pos]
    keyword_entry = _KEYWORD_TOKENS.get(raw_text.lower())
    if keyword_entry is not None:
        token_type, normalized_value = keyword_entry
        token_value = normalized_value if normalized_value is not None else raw_text
        return Token(token_type, token_value, start_pos), pos

    return Token(TokenType.IDENT, raw_text, start_pos), pos
