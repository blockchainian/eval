from __future__ import annotations

from dataclasses import dataclass
from typing import TypeAlias

from .errors import FilterSyntaxError
from .lexer import Scalar, Token, tokenize


@dataclass(frozen=True, slots=True)
class Comparison:
    path: tuple[str, ...]
    operator: str
    operand: Scalar | tuple[Scalar, ...]


@dataclass(frozen=True, slots=True)
class Negation:
    child: Expression


@dataclass(frozen=True, slots=True)
class Junction:
    operator: str
    children: tuple[Expression, ...]


Expression: TypeAlias = Comparison | Negation | Junction
_COMPARISONS = {"==", "!=", "<", ">", "<=", ">=", "contains", "in"}


class Parser:
    def __init__(self, source: str) -> None:
        self._tokens = tokenize(source)
        self._current = next(self._tokens)

    def parse(self) -> Expression:
        expression = self._parse_or()
        if self._current.kind != "end":
            raise FilterSyntaxError("Unexpected trailing token", self._current.position)

        return expression

    def _take(self, kind: str) -> Token:
        token = self._current
        if token.kind != kind:
            raise FilterSyntaxError(f"Expected {kind}", token.position)

        self._current = next(self._tokens)
        return token

    def _accept(self, kind: str) -> bool:
        if self._current.kind != kind:
            return False

        self._take(kind)
        return True

    def _parse_or(self) -> Expression:
        children = [self._parse_and()]
        while self._accept("or"):
            children.append(self._parse_and())

        return children[0] if len(children) == 1 else Junction("or", tuple(children))

    def _parse_and(self) -> Expression:
        children = [self._parse_unary()]
        while self._accept("and"):
            children.append(self._parse_unary())

        return children[0] if len(children) == 1 else Junction("and", tuple(children))

    def _parse_unary(self) -> Expression:
        negate = False
        while self._accept("not"):
            negate = not negate

        if self._accept("("):
            child = self._parse_or()
            self._take(")")
        else:
            child = self._parse_comparison()

        return Negation(child) if negate else child

    def _parse_comparison(self) -> Comparison:
        path: list[str] = []
        while True:
            name = self._take("identifier").value
            assert isinstance(name, str)
            path.append(name)
            if not self._accept("."):
                break

        operator = self._current.kind
        if operator not in _COMPARISONS:
            raise FilterSyntaxError("Expected comparison operator", self._current.position)

        self._take(operator)
        operand = self._parse_list() if operator == "in" else self._take("literal").value
        return Comparison(tuple(path), operator, operand)

    def _parse_list(self) -> tuple[Scalar, ...]:
        self._take("[")
        if self._accept("]"):
            return ()

        values = [self._take("literal").value]
        while self._accept(","):
            values.append(self._take("literal").value)

        self._take("]")
        return tuple(values)
