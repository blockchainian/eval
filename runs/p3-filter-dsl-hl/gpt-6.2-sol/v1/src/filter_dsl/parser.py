"""Parse tokens into an immutable expression tree."""

from collections.abc import Iterator
from dataclasses import dataclass
from typing import TypeAlias

from .errors import FilterSyntaxError
from .lexer import Scalar, Token, tokenize

_COMPARISONS = frozenset({"==", "!=", "<", "<=", ">", ">=", "IN", "CONTAINS"})
_PRECEDENCE = {"OR": 1, "AND": 2, "NOT": 3}


@dataclass(frozen=True, slots=True)
class Compare:
    path: tuple[str, ...]
    operator: str
    operand: Scalar | tuple[Scalar, ...]


@dataclass(frozen=True, slots=True)
class Negate:
    operand: "Expression"


@dataclass(frozen=True, slots=True)
class Boolean:
    operator: str
    left: "Expression"
    right: "Expression"


Expression: TypeAlias = Compare | Negate | Boolean


class _Parser:
    def __init__(self, source: str) -> None:
        self.tokens: Iterator[Token] = tokenize(source)
        self.current: Token = next(self.tokens)

    def advance(self) -> Token:
        previous = self.current
        self.current = next(self.tokens)
        return previous

    def require(self, kind: str, message: str) -> Token:
        if self.current.kind != kind:
            raise FilterSyntaxError(message, self.current.offset)
        return self.advance()

    def read_comparison(self) -> Compare:
        path: list[str] = []
        while True:
            field = self.require("identifier", "Expected a field identifier").value
            assert isinstance(field, str)
            path.append(field)
            if self.current.kind != ".":
                break
            self.advance()

        if self.current.kind not in _COMPARISONS:
            raise FilterSyntaxError("Expected a comparison operator", self.current.offset)
        operator = self.advance().kind
        if operator == "IN":
            return Compare(tuple(path), operator, self.read_list())
        operand = self.require("literal", "Expected a scalar literal").value
        return Compare(tuple(path), operator, operand)

    def read_list(self) -> tuple[Scalar, ...]:
        self.require("[", "Expected '[' after IN")
        items: list[Scalar] = []
        if self.current.kind != "]":
            while True:
                items.append(self.require("literal", "Expected a scalar literal").value)
                if self.current.kind != ",":
                    break
                self.advance()
        self.require("]", "Expected ']' after list elements")
        return tuple(items)

    def parse(self) -> Expression:
        expressions: list[Expression] = []
        operators: list[str] = []
        open_groups = 0
        needs_operand = True

        while True:
            kind = self.current.kind
            if needs_operand:
                if kind in {"(", "NOT"}:
                    operators.append(self.advance().kind)
                    if kind == "(":
                        open_groups += 1
                else:
                    expressions.append(self.read_comparison())
                    needs_operand = False
            elif kind in {"AND", "OR"}:
                # Reducing equal precedence first makes binary operators left-associative.
                while operators and _PRECEDENCE.get(operators[-1], 0) >= _PRECEDENCE[kind]:
                    _reduce(expressions, operators.pop())
                operators.append(self.advance().kind)
                needs_operand = True
            elif kind == ")" and open_groups:
                while operators[-1] != "(":
                    _reduce(expressions, operators.pop())
                operators.pop()
                open_groups -= 1
                self.advance()
            elif kind == "end" and not open_groups:
                while operators:
                    _reduce(expressions, operators.pop())
                return expressions.pop()
            else:
                message = "Expected ')'" if open_groups else "Unexpected trailing token"
                raise FilterSyntaxError(message, self.current.offset)


def _reduce(expressions: list[Expression], operator: str) -> None:
    right = expressions.pop()
    if operator == "NOT":
        expressions.append(Negate(right))
    else:
        left = expressions.pop()
        expressions.append(Boolean(operator, left, right))


def parse(source: str) -> Expression:
    return _Parser(source).parse()
