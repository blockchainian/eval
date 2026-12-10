"""Build an immutable expression tree from filter tokens."""

from dataclasses import dataclass
from typing import TypeAlias

from ._lexer import _Scalar, _Token, _scan
from .errors import FilterSyntaxError

_COMPARISONS = frozenset(("==", "!=", "<", "<=", ">", ">=", "IN", "CONTAINS"))
_PRECEDENCE = {"(": 0, "OR": 1, "AND": 2, "NOT": 3}


@dataclass(frozen=True, slots=True)
class _Comparison:
    path: tuple[str, ...]
    operator: str
    right: _Scalar | tuple[_Scalar, ...]


@dataclass(frozen=True, slots=True)
class _Not:
    operand: "_Expression"


@dataclass(frozen=True, slots=True)
class _Binary:
    operator: str
    left: "_Expression"
    right: "_Expression"


_Expression: TypeAlias = _Comparison | _Not | _Binary


class _Parser:
    def __init__(self, source: str) -> None:
        self._tokens = _scan(source)
        self._current = next(self._tokens)

    def _advance(self) -> _Token:
        token = self._current
        self._current = next(self._tokens)
        return token

    def _take(self, kind: str) -> _Token:
        if self._current.kind != kind:
            raise FilterSyntaxError(f"Expected {kind}", self._current.offset)
        return self._advance()

    def _read_field(self) -> str:
        value = self._take("identifier").value
        assert isinstance(value, str)
        return value

    def _read_list(self) -> tuple[_Scalar, ...]:
        self._take("[")
        values: list[_Scalar] = []

        if self._current.kind != "]":
            values.append(self._take("literal").value)
            while self._current.kind == ",":
                self._advance()
                values.append(self._take("literal").value)

        self._take("]")
        return tuple(values)

    def _read_comparison(self) -> _Comparison:
        path = [self._read_field()]
        while self._current.kind == ".":
            self._advance()
            path.append(self._read_field())

        operator = self._current.kind
        if operator not in _COMPARISONS:
            raise FilterSyntaxError("Expected a comparison operator", self._current.offset)
        self._advance()

        right = self._read_list() if operator == "IN" else self._take("literal").value
        return _Comparison(tuple(path), operator, right)

    def _parse(self) -> _Expression:
        operators: list[str] = []
        operands: list[_Expression] = []
        openings = 0
        expect_operand = True

        while True:
            token = self._current
            kind = token.kind

            if expect_operand:
                if kind in ("NOT", "("):
                    if kind == "(":
                        openings += 1
                    operators.append(kind)
                    self._advance()
                    continue
                operands.append(self._read_comparison())
                expect_operand = False
                continue

            if kind in ("AND", "OR"):
                while operators and _PRECEDENCE[operators[-1]] >= _PRECEDENCE[kind]:
                    _reduce(operators.pop(), operands)
                operators.append(kind)
                self._advance()
                expect_operand = True
                continue

            if kind == ")" and openings:
                while operators[-1] != "(":
                    _reduce(operators.pop(), operands)
                operators.pop()
                openings -= 1
                self._advance()
                continue

            if kind != "end of input":
                raise FilterSyntaxError("Unexpected trailing token", token.offset)
            if openings:
                raise FilterSyntaxError("Expected ')'", token.offset)

            while operators:
                _reduce(operators.pop(), operands)
            return operands[0]


def _reduce(operator: str, operands: list[_Expression]) -> None:
    right = operands.pop()
    if operator == "NOT":
        operands.append(_Not(right))
    else:
        operands.append(_Binary(operator, operands.pop(), right))
