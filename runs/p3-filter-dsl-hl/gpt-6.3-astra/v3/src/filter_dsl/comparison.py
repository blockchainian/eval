from collections.abc import Mapping
from dataclasses import dataclass
from operator import ge, gt, le, lt

from .errors import FilterEvaluationError
from .types import Scalar


_MISSING = object()
_ORDERING = {"<": lt, "<=": le, ">": gt, ">=": ge}


def _equals_literal(field: object, literal: Scalar) -> bool:
    if isinstance(field, bool) or isinstance(literal, bool):
        return field is literal
    return field == literal


def _is_number(operand: object) -> bool:
    return isinstance(operand, (int, float)) and not isinstance(operand, bool)


def _contains_literal(field: object, literal: Scalar) -> bool:
    if isinstance(field, str):
        if not isinstance(literal, str):
            raise FilterEvaluationError("String containment requires a string literal")
        return literal in field

    if isinstance(field, (list, tuple)):
        return any(_equals_literal(element, literal) for element in field)

    raise FilterEvaluationError("CONTAINS requires a string, list or tuple field")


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

        if isinstance(self.operand, tuple):
            return any(_equals_literal(field, literal) for literal in self.operand)
        if self.operator == "==":
            return _equals_literal(field, self.operand)
        if self.operator == "!=":
            return not _equals_literal(field, self.operand)
        if self.operator == "contains":
            return _contains_literal(field, self.operand)

        both_numbers = _is_number(field) and _is_number(self.operand)
        both_strings = isinstance(field, str) and isinstance(self.operand, str)
        if not (both_numbers or both_strings):
            raise FilterEvaluationError(
                f"{self.operator} requires two numbers or two strings"
            )
        return _ORDERING[self.operator](field, self.operand)
