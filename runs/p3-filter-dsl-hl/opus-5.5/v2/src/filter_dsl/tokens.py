"""Token types produced by the lexer and consumed by the parser."""

from dataclasses import dataclass
from enum import Enum, auto

from filter_dsl.nodes import Scalar


class TokenKind(Enum):
    """Every kind of token the lexer can emit."""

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
    """One lexical token.

    `text` is the exact source slice; `value` is the decoded literal for
    STRING, NUMBER, TRUE, FALSE and NULL tokens and `None` for every other kind.
    `position` is the 0-based offset of the token's first character; the EOF
    token's position equals the length of the source.
    """

    kind: TokenKind
    text: str
    position: int
    value: Scalar = None
