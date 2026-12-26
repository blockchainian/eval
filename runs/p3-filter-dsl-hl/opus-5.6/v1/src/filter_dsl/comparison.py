"""Compare one record field with the literal operand of a filter expression."""

import operator
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from typing import Any, Final, TypeAlias

from .errors import FilterEvaluationError
from .lexer import Literal

_MISSING: Final = object()

_ORDERING_OPERATORS: dict[str, Callable[[Any, Any], bool]] = {
    "<": operator.lt,
    "<=": operator.le,
    ">": operator.gt,
    ">=": operator.ge,
}


@dataclass(frozen=True, slots=True)
class ScalarComparison:
    """`field <operator> literal`, for every operator except `in`."""

    field_path: tuple[str, ...]
    operator: str
    literal: Literal

    def evaluate(self, record: Mapping[str, object]) -> bool:
        field_value = _resolve_field(record, self.field_path)

        if field_value is _MISSING:
            return self.operator == "!="

        match self.operator:
            case "==":
                return _equals_strictly(field_value, self.literal)
            case "!=":
                return not _equals_strictly(field_value, self.literal)
            case "contains":
                return _contains(field_value, self.literal)
            case _:
                return _is_ordered(field_value, self.operator, self.literal)


@dataclass(frozen=True, slots=True)
class MembershipComparison:
    """`field in [literal, ...]`."""

    field_path: tuple[str, ...]
    literals: tuple[Literal, ...]

    def evaluate(self, record: Mapping[str, object]) -> bool:
        field_value = _resolve_field(record, self.field_path)

        if field_value is _MISSING:
            return False

        return any(_equals_strictly(field_value, literal) for literal in self.literals)


Comparison: TypeAlias =ScalarComparison | MembershipComparison


def _resolve_field(record: Mapping[str, object], field_path: tuple[str, ...]) -> object:
    current: object = record

    for key in field_path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]

    return current


def _equals_strictly(left: object, right: Literal) -> bool:
    if isinstance(left, bool) != isinstance(right, bool):
        return False

    return bool(left == right)


def _is_ordered(field_value: object, ordering_operator: str, literal: Literal) -> bool:
    both_numeric = _is_number(field_value) and _is_number(literal)
    both_strings = isinstance(field_value, str) and isinstance(literal, str)

    if not both_numeric and not both_strings:
        raise FilterEvaluationError(
            f"Cannot apply '{ordering_operator}' to "
            f"{type(field_value).__name__} and {type(literal).__name__}"
        )

    return _ORDERING_OPERATORS[ordering_operator](field_value, literal)


def _is_number(operand: object) -> bool:
    return isinstance(operand, (int, float)) and not isinstance(operand, bool)


def _contains(field_value: object, literal: Literal) -> bool:
    if isinstance(field_value, str):
        if not isinstance(literal, str):
            raise FilterEvaluationError(
                f"'contains' on a str field requires a str operand, got {type(literal).__name__}"
            )
        return literal in field_value

    if isinstance(field_value, (list, tuple)):
        return any(_equals_strictly(element, literal) for element in field_value)

    raise FilterEvaluationError(
        f"'contains' requires a str, list or tuple field, got {type(field_value).__name__}"
    )
