import operator
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Protocol, TypeAlias

from .errors import FilterEvaluationError
from .lexer import Scalar

Record: TypeAlias = Mapping[str, object]
_ORDER = {"<": operator.lt, "<=": operator.le, ">": operator.gt, ">=": operator.ge}


class Expression(Protocol):
    def matches(self, record: Record) -> bool: ...


def _equal(value: object, literal: Scalar) -> bool:
    if isinstance(value, bool) != isinstance(literal, bool):
        return False
    return value == literal


def _contains(value: object, literal: Scalar) -> bool:
    if isinstance(value, str):
        if not isinstance(literal, str):
            raise FilterEvaluationError("String containment requires a string literal")
        return literal in value

    if isinstance(value, (list, tuple)):
        return any(_equal(item, literal) for item in value)

    raise FilterEvaluationError("Expected a string, list or tuple for contains")


def _is_number(value: object) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


@dataclass(frozen=True, slots=True)
class Comparison:
    path: tuple[str, ...]
    op: str
    operand: Scalar | tuple[Scalar, ...]

    def matches(self, record: Record) -> bool:
        value: object = record
        for key in self.path:
            if not isinstance(value, Mapping) or key not in value:
                return self.op == "!="
            value = value[key]

        right = self.operand
        if isinstance(right, tuple):
            return any(_equal(value, item) for item in right)
        if self.op == "==":
            return _equal(value, right)
        if self.op == "!=":
            return not _equal(value, right)
        if self.op == "contains":
            return _contains(value, right)

        if (_is_number(value) and _is_number(right)) or (
            isinstance(value, str) and isinstance(right, str)
        ):
            return _ORDER[self.op](value, right)

        raise FilterEvaluationError(
            f"Cannot compare {type(value).__name__} {self.op} {type(right).__name__}"
        )


@dataclass(frozen=True, slots=True)
class Negation:
    child: Expression

    def matches(self, record: Record) -> bool:
        return not self.child.matches(record)


@dataclass(frozen=True, slots=True)
class Junction:
    op: str
    children: tuple[Expression, ...]

    def matches(self, record: Record) -> bool:
        results = (child.matches(record) for child in self.children)
        return all(results) if self.op == "and" else any(results)
