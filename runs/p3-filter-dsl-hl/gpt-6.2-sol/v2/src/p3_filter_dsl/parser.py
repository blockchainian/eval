from __future__ import annotations

from dataclasses import dataclass
from typing import TypeAlias

from .errors import FilterSyntaxError
from .lexer import Scalar, tokenize

_COMPARISONS = frozenset({"==", "!=", "<", "<=", ">", ">=", "in", "contains"})
_PRECEDENCE = {"(": 0, "or": 1, "and": 2, "not": 3}


@dataclass(frozen=True, slots=True)
class Comparison:
    path: tuple[str, ...]
    operator: str
    operand: Scalar | tuple[Scalar, ...]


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
        self._token = next(self._tokens)

    def _take(self, kind: str, description: str) -> Scalar:
        token = self._token
        if token.kind != kind:
            raise FilterSyntaxError(f"Expected {description}", token.offset)

        self._token = next(self._tokens)
        return token.value

    def _parse_comparison(self) -> Comparison:
        path: list[str] = []
        while True:
            part = self._take("identifier", "a field identifier")
            assert isinstance(part, str)
            path.append(part)

            if self._token.kind != ".":
                break
            self._token = next(self._tokens)

        operator = self._token.kind
        if operator not in _COMPARISONS:
            raise FilterSyntaxError("Expected a comparison operator", self._token.offset)
        self._token = next(self._tokens)

        operand: Scalar | tuple[Scalar, ...]
        if operator == "in":
            self._take("[", "'['")
            values: list[Scalar] = []
            if self._token.kind != "]":
                while True:
                    values.append(self._take("literal", "a scalar literal"))
                    if self._token.kind != ",":
                        break
                    self._token = next(self._tokens)

            self._take("]", "']'")
            operand = tuple(values)
        else:
            operand = self._take("literal", "a scalar literal")

        return Comparison(tuple(path), operator, operand)

    def parse(self) -> Expression:
        operands: list[Expression] = []
        operators: list[str] = []
        depth = 0
        expect_operand = True

        def reduce() -> None:
            operator = operators.pop()
            right = operands.pop()
            if operator == "not":
                operands.append(Negation(right))
            else:
                operands.append(Junction(operator, operands.pop(), right))

        while True:
            kind = self._token.kind
            if expect_operand:
                if kind in ("not", "("):
                    operators.append(kind)
                    if kind == "(":
                        depth += 1
                    self._token = next(self._tokens)
                else:
                    operands.append(self._parse_comparison())
                    expect_operand = False
            elif kind in ("and", "or"):
                while operators and _PRECEDENCE[operators[-1]] >= _PRECEDENCE[kind]:
                    reduce()

                operators.append(kind)
                self._token = next(self._tokens)
                expect_operand = True
            elif kind == ")" and depth:
                while operators[-1] != "(":
                    reduce()

                operators.pop()
                depth -= 1
                self._token = next(self._tokens)
            elif kind == "end":
                if depth:
                    raise FilterSyntaxError("Expected ')'", self._token.offset)

                while operators:
                    reduce()

                return operands[0]
            else:
                raise FilterSyntaxError("Unexpected token", self._token.offset)


def parse(source: str) -> Expression:
    return _Parser(source).parse()
