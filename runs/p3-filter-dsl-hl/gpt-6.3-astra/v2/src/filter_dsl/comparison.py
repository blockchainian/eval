from collections.abc import Mapping
from dataclasses import dataclass
from operator import ge, gt, le, lt
from typing import TypeAlias, TypeGuard

from .errors import FilterEvaluationError


Scalar: TypeAlias = str | int | float | bool | None
_MISSING = object()
_ORDER_BY_OPERATOR = {"<": lt, "<=": le, ">": gt, ">=": ge}


def _is_number(operand: object) -> TypeGuard[int | float]:
    return isinstance(operand, (int, float)) and not isinstance(operand, bool)


def _equals_literal(field_value: object, literal: Scalar) -> bool:
    if literal is None or isinstance(literal, bool):
        return field_value is literal
    if isinstance(literal, str):
        return isinstance(field_value, str) and field_value == literal
    return _is_number(field_value) and field_value == literal


def _contains_literal(field_value: object, literal: Scalar) -> bool:
    if isinstance(field_value, str):
        if not isinstance(literal, str):
            raise FilterEvaluationError("String containment requires a string literal")
        return literal in field_value
    if isinstance(field_value, (list, tuple)):
        return any(_equals_literal(element, literal) for element in field_value)
    raise FilterEvaluationError("CONTAINS requires a string, list or tuple field")


@dataclass(frozen=True, slots=True)
class Comparison:
    field_path: tuple[str, ...]
    operator: str
    operand: Scalar | tuple[Scalar, ...]

    def matches(self, record: Mapping[str, object]) -> bool:
        field_value: object = record
        for key in self.field_path:
            if not isinstance(field_value, Mapping):
                return self.operator == "!="
            field_value = field_value.get(key, _MISSING)
            if field_value is _MISSING:
                return self.operator == "!="

        # Only IN takes a tuple of literals.
        if isinstance(self.operand, tuple):
            return any(_equals_literal(field_value, literal) for literal in self.operand)

        literal = self.operand
        if self.operator == "==":
            return _equals_literal(field_value, literal)
        if self.operator == "!=":
            return not _equals_literal(field_value, literal)
        if self.operator == "CONTAINS":
            return _contains_literal(field_value, literal)

        if (_is_number(field_value) and _is_number(literal)) or (
            isinstance(field_value, str) and isinstance(literal, str)
        ):
            return _ORDER_BY_OPERATOR[self.operator](field_value, literal)
        raise FilterEvaluationError(f"{self.operator} requires two numbers or two strings")
