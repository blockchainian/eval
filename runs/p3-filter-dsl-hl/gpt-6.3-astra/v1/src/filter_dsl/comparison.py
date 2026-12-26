import operator
from collections.abc import Mapping
from dataclasses import dataclass
from typing import TypeGuard

from .errors import FilterEvaluationError

Scalar = str | int | float | bool | None

_MISSING = object()
_ORDERING = {"<": operator.lt, "<=": operator.le, ">": operator.gt, ">=": operator.ge}


def _is_number(candidate: object) -> TypeGuard[int | float]:
    return isinstance(candidate, (int, float)) and not isinstance(candidate, bool)


def _equals(field: object, literal: Scalar) -> bool:
    if literal is None or isinstance(literal, bool):
        return field is literal
    if isinstance(literal, str):
        return isinstance(field, str) and field == literal
    return _is_number(field) and field == literal


def _contains(field: object, literal: Scalar) -> bool:
    if isinstance(field, str):
        if not isinstance(literal, str):
            raise FilterEvaluationError("String containment requires a string literal")
        return literal in field
    if isinstance(field, (list, tuple)):
        return any(_equals(element, literal) for element in field)
    raise FilterEvaluationError("CONTAINS requires a string, list, or tuple field")


@dataclass(frozen=True, slots=True)
class Comparison:
    path: tuple[str, ...]
    operator: str
    operand: Scalar | tuple[Scalar, ...]

    def matches(self, record: Mapping[str, object]) -> bool:
        field: object = record
        for key in self.path:
            if not isinstance(field, Mapping):
                return self.operator == "!="
            field = field.get(key, _MISSING)
            if field is _MISSING:
                return self.operator == "!="

        operand = self.operand
        if isinstance(operand, tuple):
            # Only IN takes a list of literals.
            return any(_equals(field, literal) for literal in operand)
        if self.operator == "==":
            return _equals(field, operand)
        if self.operator == "!=":
            return not _equals(field, operand)
        if self.operator == "CONTAINS":
            return _contains(field, operand)

        if (_is_number(field) and _is_number(operand)) or (
            isinstance(field, str) and isinstance(operand, str)
        ):
            return _ORDERING[self.operator](field, operand)
        raise FilterEvaluationError(
            f"{self.operator} requires two numbers or two strings"
        )
