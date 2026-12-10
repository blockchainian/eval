"""Recursive-descent parser producing an immutable syntax tree."""

from dataclasses import dataclass

from .errors import FilterSyntaxError
from .lexer import Scalar, Token, TokenKind, tokenize


@dataclass(frozen=True)
class Comparison:
    path: tuple[str, ...]
    operator: str
    operand: Scalar | tuple[Scalar, ...]


@dataclass(frozen=True)
class Not:
    operand: "Node"


@dataclass(frozen=True)
class And:
    left: "Node"
    right: "Node"


@dataclass(frozen=True)
class Or:
    left: "Node"
    right: "Node"


Node = Comparison | Not | And | Or

_SCALAR_OPERATORS = frozenset({"==", "!=", "<", "<=", ">", ">=", "CONTAINS"})
_LITERAL_KEYWORDS = frozenset({"TRUE", "FALSE", "NULL"})


class _Parser:
    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    def _peek(self) -> Token:
        return self._tokens[self._index]

    def _advance(self) -> Token:
        token = self._tokens[self._index]
        if token.kind is not TokenKind.EOF:
            self._index += 1
        return token

    def _is_keyword(self, word: str) -> bool:
        token = self._peek()
        return token.kind is TokenKind.KEYWORD and token.text == word

    def _is_punct(self, char: str) -> bool:
        token = self._peek()
        return token.kind is TokenKind.PUNCT and token.text == char

    def _reject(self, expected: str) -> FilterSyntaxError:
        token = self._peek()
        if token.kind is TokenKind.EOF:
            return FilterSyntaxError(f"Expected {expected} but reached end of input", token.position)
        return FilterSyntaxError(f"Expected {expected} but found {token.text!r}", token.position)

    def _expect_punct(self, char: str) -> Token:
        if not self._is_punct(char):
            raise self._reject(repr(char))
        return self._advance()

    def parse_expression(self) -> Node:
        node = self._parse_or()
        if self._peek().kind is not TokenKind.EOF:
            raise self._reject("end of input")
        return node

    def _parse_or(self) -> Node:
        node = self._parse_and()
        while self._is_keyword("OR"):
            self._advance()
            node = Or(node, self._parse_and())
        return node

    def _parse_and(self) -> Node:
        node = self._parse_not()
        while self._is_keyword("AND"):
            self._advance()
            node = And(node, self._parse_not())
        return node

    def _parse_not(self) -> Node:
        if self._is_keyword("NOT"):
            self._advance()
            return Not(self._parse_not())

        if self._is_punct("("):
            self._advance()
            node = self._parse_or()
            self._expect_punct(")")
            return node

        return self._parse_comparison()

    def _parse_comparison(self) -> Comparison:
        path = self._parse_path()

        token = self._peek()
        if token.kind is TokenKind.OPERATOR:
            operator = token.text
        elif token.kind is TokenKind.KEYWORD and token.text in ("IN", "CONTAINS"):
            operator = token.text
        else:
            raise self._reject("comparison operator")
        self._advance()

        if operator in _SCALAR_OPERATORS:
            return Comparison(path, operator, self._parse_scalar())

        return Comparison(path, operator, self._parse_list())

    def _parse_path(self) -> tuple[str, ...]:
        parts = [self._parse_identifier()]
        while self._is_punct("."):
            self._advance()
            parts.append(self._parse_identifier())
        return tuple(parts)

    def _parse_identifier(self) -> str:
        if self._peek().kind is not TokenKind.IDENT:
            raise self._reject("field name")
        return self._advance().text

    def _parse_scalar(self) -> Scalar:
        token = self._peek()
        is_literal_keyword = token.kind is TokenKind.KEYWORD and token.text in _LITERAL_KEYWORDS
        if token.kind not in (TokenKind.STRING, TokenKind.NUMBER) and not is_literal_keyword:
            raise self._reject("literal value")
        return self._advance().value

    def _parse_list(self) -> tuple[Scalar, ...]:
        self._expect_punct("[")
        if self._is_punct("]"):
            self._advance()
            return ()

        items = [self._parse_scalar()]
        while self._is_punct(","):
            self._advance()
            items.append(self._parse_scalar())

        self._expect_punct("]")
        return tuple(items)


def parse(expression: str) -> Node:
    """Parse ``expression`` into a syntax tree, raising FilterSyntaxError on failure."""
    tokens = tokenize(expression)
    return _Parser(tokens).parse_expression()
