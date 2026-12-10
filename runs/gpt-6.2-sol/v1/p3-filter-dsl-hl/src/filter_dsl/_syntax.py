"""Tokenize filter source and build an immutable expression tree."""

from __future__ import annotations

import re
from collections.abc import Iterator
from dataclasses import dataclass
from decimal import Decimal
from typing import TypeAlias

from .errors import FilterSyntaxError

Scalar: TypeAlias = str | int | float | bool | None

_IDENTIFIER = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_NUMBER = re.compile(r"-?[0-9]+(?:\.[0-9]+)?")
_KEYWORDS = {"and", "or", "not", "in", "contains", "true", "false", "null"}
_COMPARISONS = {"==", "!=", "<", "<=", ">", ">=", "in", "contains"}
_LITERALS = {"scalar", "true", "false", "null"}
_PRECEDENCE = {"(": 0, "or": 1, "and": 2, "not": 3}
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}


@dataclass(frozen=True, slots=True)
class _Token:
    kind: str
    offset: int
    value: Scalar = None


@dataclass(frozen=True, slots=True)
class Comparison:
    path: tuple[str, ...]
    operator: str
    operand: Scalar | tuple[Scalar, ...]


@dataclass(frozen=True, slots=True)
class Negation:
    operand: Expression


@dataclass(frozen=True, slots=True)
class Boolean:
    operator: str
    left: Expression
    right: Expression


Expression: TypeAlias = Comparison | Negation | Boolean


def _read_string(source: str, offset: int) -> tuple[str, int]:
    quote = source[offset]
    offset += 1
    characters: list[str] = []

    while offset < len(source):
        character = source[offset]
        if character == quote:
            return "".join(characters), offset + 1

        if character == "\\":
            if offset + 1 == len(source):
                break

            escaped = source[offset + 1]
            if escaped not in _ESCAPES:
                raise FilterSyntaxError("Invalid string escape", offset)

            characters.append(_ESCAPES[escaped])
            offset += 2
        else:
            characters.append(character)
            offset += 1

    raise FilterSyntaxError("Unterminated string", len(source))


def _tokenize(source: str) -> Iterator[_Token]:
    offset = 0
    while offset < len(source):
        character = source[offset]
        if character in " \t\n\r":
            offset += 1
            continue

        start = offset
        if character in "'\"":
            value, offset = _read_string(source, offset)
            yield _Token("scalar", start, value)
            continue

        number = _NUMBER.match(source, offset)
        if number is not None:
            digits = number[0]
            offset = number.end()
            if "." in digits:
                numeric: int | float = float(digits)
            else:
                if source[offset:offset + 1] == ".":
                    raise FilterSyntaxError("Expected digits after decimal point", offset)

                try:
                    numeric = int(digits)
                except ValueError:
                    # Preserve valid integers beyond Python's string conversion limit.
                    numeric = int(Decimal(digits))

            yield _Token("scalar", start, numeric)
            continue

        identifier = _IDENTIFIER.match(source, offset)
        if identifier is not None:
            spelling = identifier[0]
            keyword = spelling.lower()
            offset = identifier.end()
            if keyword in _KEYWORDS:
                yield _Token(keyword, start)
            else:
                yield _Token("identifier", start, spelling)
            continue

        pair = source[offset:offset + 2]
        if pair in {"==", "!=", "<=", ">="}:
            offset += 2
            yield _Token(pair, start)
        elif character in "()[].,<>":
            offset += 1
            yield _Token(character, start)
        else:
            raise FilterSyntaxError(f"Unexpected character {character!r}", offset)

    yield _Token("end", len(source))


class Parser:
    def __init__(self, source: str) -> None:
        self._tokens = _tokenize(source)
        self._current = next(self._tokens)

    def _advance(self) -> _Token:
        token = self._current
        self._current = next(self._tokens)
        return token

    def _take(self, kind: str) -> _Token:
        if self._current.kind != kind:
            raise FilterSyntaxError(f"Expected {kind!r}", self._current.offset)

        return self._advance()

    def _read_literal(self) -> Scalar:
        if self._current.kind not in _LITERALS:
            raise FilterSyntaxError("Expected a scalar literal", self._current.offset)

        token = self._advance()
        if token.kind == "true":
            return True
        if token.kind == "false":
            return False
        return token.value

    def _read_comparison(self) -> Comparison:
        path: list[str] = []
        while True:
            identifier = self._take("identifier").value
            assert isinstance(identifier, str)
            path.append(identifier)
            if self._current.kind != ".":
                break
            self._advance()

        if self._current.kind not in _COMPARISONS:
            raise FilterSyntaxError("Expected a comparison operator", self._current.offset)

        operator = self._advance().kind
        if operator != "in":
            return Comparison(tuple(path), operator, self._read_literal())

        self._take("[")
        items: list[Scalar] = []
        if self._current.kind != "]":
            items.append(self._read_literal())
            while self._current.kind == ",":
                self._advance()
                items.append(self._read_literal())

        self._take("]")
        return Comparison(tuple(path), operator, tuple(items))

    @staticmethod
    def _reduce(operator: str, expressions: list[Expression]) -> None:
        right = expressions.pop()
        if operator == "not":
            expressions.append(Negation(right))
        else:
            expressions.append(Boolean(operator, expressions.pop(), right))

    def parse(self) -> Expression:
        operators: list[str] = []
        expressions: list[Expression] = []
        expect_operand = True

        while True:
            kind = self._current.kind
            if expect_operand:
                if kind in {"(", "not"}:
                    operators.append(self._advance().kind)
                else:
                    expressions.append(self._read_comparison())
                    expect_operand = False
            elif kind in {"and", "or"}:
                while operators and _PRECEDENCE[operators[-1]] >= _PRECEDENCE[kind]:
                    self._reduce(operators.pop(), expressions)
                operators.append(self._advance().kind)
                expect_operand = True
            elif kind == ")":
                while operators and operators[-1] != "(":
                    self._reduce(operators.pop(), expressions)
                if not operators:
                    raise FilterSyntaxError("Unexpected ')'", self._current.offset)
                operators.pop()
                self._advance()
            elif kind == "end":
                while operators:
                    operator = operators.pop()
                    if operator == "(":
                        raise FilterSyntaxError("Expected ')'", self._current.offset)
                    self._reduce(operator, expressions)
                return expressions.pop()
            else:
                raise FilterSyntaxError("Unexpected token after expression", self._current.offset)
