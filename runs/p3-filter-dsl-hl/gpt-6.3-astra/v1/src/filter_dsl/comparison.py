from collections.abc import Mapping
from dataclasses import dataclass
from operator import ge, gt, le, lt
from typing import TypeAlias

from .errors import FilterEvaluationError


Scalar: TypeAlias = str | int | float | bool | None
_MISSING = object()
_ORDERING = {"<": lt, "<=": le, ">": gt, ">=": ge}


def _resolve(record: Mapping[str, object], path: tuple[str, ...]) -> object:
    current: object = record
    for key in path:
        if not isinstance(current, Mapping):
            return _MISSING
        current = current.get(key, _MISSING)
    return current


def _equal(field: object, literal: Scalar) -> bool:
    if isinstance(field, bool) or isinstance(literal, bool) or literal is None:
        return field is literal
    return bool(field == literal)


def _is_number(operand: object) -> bool:
    return isinstance(operand, (int, float)) and not isinstance(operand, bool)


def _contains(field: object, literal: Scalar) -> bool:
    if isinstance(field, str):
        if not isinstance(literal, str):
            raise FilterEvaluationError("String containment requires a string literal")
        return literal in field
    if isinstance(field, (list, tuple)):
        return any(_equal(element, literal) for element in field)
    raise FilterEvaluationError("CONTAINS requires a string, list or tuple field")


@dataclass(frozen=True, slots=True)
class Comparison:
    path: tuple[str, ...]
    operator: str
    operand: Scalar | tuple[Scalar, ...]

    def matches(self, record: Mapping[str, object]) -> bool:
        field = _resolve(record, self.path)
        if field is _MISSING:
            return self.operator == "!="

        if isinstance(self.operand, tuple):
            # Only IN accepts a list of literals.
            return any(_equal(field, literal) for literal in self.operand)
        if self.operator == "==":
            return _equal(field, self.operand)
        if self.operator == "!=":
            return not _equal(field, self.operand)
        if self.operator == "CONTAINS":
            return _contains(field, self.operand)

        both_strings = isinstance(field, str) and isinstance(self.operand, str)
        if both_strings or (_is_number(field) and _is_number(self.operand)):
            return bool(_ORDERING[self.operator](field, self.operand))
        raise FilterEvaluationError(f"{self.operator} requires two numbers or two strings")
