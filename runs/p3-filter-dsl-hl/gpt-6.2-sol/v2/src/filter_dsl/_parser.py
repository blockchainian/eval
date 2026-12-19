from __future__ import annotations

from dataclasses import dataclass
from typing import TypeAlias, cast

from ._errors import FilterSyntaxError
from ._lexer import Scalar, tokenize

_COMPARISONS = {"==", "!=", "<", "<=", ">", ">=", "CONTAINS", "IN"}
_PRECEDENCE = {"(": 0, "OR": 1, "AND": 2, "NOT": 3}


@dataclass(frozen=True, slots=True)
class Comparison:
    path: tuple[str, ...]
    operator: str
    right: Scalar | tuple[Scalar, ...]


@dataclass(frozen=True, slots=True)
class Negation:
    operand: Expression


@dataclass(frozen=True, slots=True)
class Junction:
    operator: str
    left: Expression
    right: Expression


Expression: TypeAlias = Comparison | Negation | Junction


class _Parser:
    def __init__(self, source: str) -> None:
        self._tokens = tokenize(source)
        self._current = next(self._tokens)
        self._operators: list[str] = []
        self._operands: list[Expression] = []

    def _take(self, kind: str, expected: str) -> Scalar:
        token = self._current
        if token.kind != kind:
            raise FilterSyntaxError(f"Expected {expected}", token.offset)
        self._advance()
        return token.value

    def _advance(self) -> None:
        self._current = next(self._tokens)

    def _read_list(self) -> tuple[Scalar, ...]:
        self._take("[", "'['")
        items: list[Scalar] = []
        if self._current.kind != "]":
            items.append(self._take("scalar", "a scalar literal"))
            while self._current.kind == ",":
                self._advance()
                items.append(self._take("scalar", "a scalar literal"))
        self._take("]", "']'")
        return tuple(items)

    def _read_comparison(self) -> Comparison:
        path = [cast(str, self._take("identifier", "a field identifier"))]
        while self._current.kind == ".":
            self._advance()
            path.append(cast(str, self._take("identifier", "a field identifier")))

        operator = self._current.kind
        if operator not in _COMPARISONS:
            raise FilterSyntaxError("Expected a comparison operator", self._current.offset)
        self._advance()
        if operator == "IN":
            right: Scalar | tuple[Scalar, ...] = self._read_list()
        else:
            right = self._take("scalar", "a scalar literal")
        return Comparison(tuple(path), operator, right)

    def _reduce(self) -> None:
        operator = self._operators.pop()
        right = self._operands.pop()
        if operator == "NOT":
            self._operands.append(Negation(right))
        else:
            left = self._operands.pop()
            self._operands.append(Junction(operator, left, right))

    def _close_group(self) -> None:
        while self._operators and self._operators[-1] != "(":
            self._reduce()
        if not self._operators:
            raise FilterSyntaxError("Unexpected ')'", self._current.offset)
        self._operators.pop()
        self._advance()

    def parse(self) -> Expression:
        while True:
            while self._current.kind in {"NOT", "("}:
                prefix = self._current.kind
                self._operators.append(prefix)
                self._advance()
            self._operands.append(self._read_comparison())

            while self._current.kind == ")":
                self._close_group()
            operator = self._current.kind
            if operator not in {"AND", "OR"}:
                break

            # Reducing equal precedence first makes AND and OR left-associative.
            while self._operators and _PRECEDENCE[self._operators[-1]] >= _PRECEDENCE[operator]:
                self._reduce()
            self._operators.append(operator)
            self._advance()

        if self._current.kind != "end":
            raise FilterSyntaxError("Unexpected token", self._current.offset)
        while self._operators:
            if self._operators[-1] == "(":
                raise FilterSyntaxError("Expected ')'", self._current.offset)
            self._reduce()
        return self._operands.pop()


def parse(source: str) -> Expression:
    return _Parser(source).parse()
