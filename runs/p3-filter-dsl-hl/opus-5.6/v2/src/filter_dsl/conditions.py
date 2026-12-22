"""Atomic comparisons between a record field and literals."""

import operator
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from enum import Enum
from typing import Any, Protocol, TypeAlias

from filter_dsl.errors import FilterEvaluationError

Record: TypeAlias = Mapping[str, Any]
ScalarLiteral: TypeAlias = str | int | float | bool | None
FieldPath: TypeAlias = tuple[str, ...]


class Condition(Protocol):
    """A comparison that a record either satisfies or not."""

    def matches(self, record: Record) -> bool: ...


class OrderingOperator(Enum):
    LESS = "<"
    LESS_OR_EQUAL = "<="
    GREATER = ">"
    GREATER_OR_EQUAL = ">="


_ORDERING_FUNCTIONS: dict[OrderingOperator, Callable[[Any, Any], bool]] = {
    OrderingOperator.LESS: operator.lt,
    OrderingOperator.LESS_OR_EQUAL: operator.le,
    OrderingOperator.GREATER: operator.gt,
    OrderingOperator.GREATER_OR_EQUAL: operator.ge,
}

# Marks an absent field, which is distinct from a field holding None.
_MISSING: object = object()


@dataclass(frozen=True, slots=True)
class EqualityCondition:
    field_path: FieldPath
    literal: ScalarLiteral

    def matches(self, record: Record) -> bool:
        field_value = _resolve_field(record, self.field_path)
        return field_value is not _MISSING and _is_strictly_equal(field_value, self.literal)


@dataclass(frozen=True, slots=True)
class InequalityCondition:
    field_path: FieldPath
    literal: ScalarLiteral

    def matches(self, record: Record) -> bool:
        field_value = _resolve_field(record, self.field_path)
        return field_value is _MISSING or not _is_strictly_equal(field_value, self.literal)


@dataclass(frozen=True, slots=True)
class OrderingCondition:
    field_path: FieldPath
    ordering_operator: OrderingOperator
    literal: ScalarLiteral

    def matches(self, record: Record) -> bool:
        field_value = _resolve_field(record, self.field_path)
        if field_value is _MISSING:
            return False

        both_numbers = _is_number(field_value) and _is_number(self.literal)
        both_strings = isinstance(field_value, str) and isinstance(self.literal, str)
        if not both_numbers and not both_strings:
            raise FilterEvaluationError(
                f"Operator '{self.ordering_operator.value}' cannot order field "
                f"'{'.'.join(self.field_path)}' of type {type(field_value).__name__} "
                f"against {type(self.literal).__name__}"
            )

        compare = _ORDERING_FUNCTIONS[self.ordering_operator]
        return compare(field_value, self.literal)


@dataclass(frozen=True, slots=True)
class MembershipCondition:
    field_path: FieldPath
    literals: tuple[ScalarLiteral, ...]

    def matches(self, record: Record) -> bool:
        field_value = _resolve_field(record, self.field_path)
        if field_value is _MISSING:
            return False

        return any(_is_strictly_equal(field_value, literal) for literal in self.literals)


@dataclass(frozen=True, slots=True)
class ContainmentCondition:
    field_path: FieldPath
    literal: ScalarLiteral

    def matches(self, record: Record) -> bool:
        field_value = _resolve_field(record, self.field_path)
        if field_value is _MISSING:
            return False

        if isinstance(field_value, str):
            if not isinstance(self.literal, str):
                raise FilterEvaluationError(
                    f"Operator 'contains' on string field '{'.'.join(self.field_path)}' "
                    f"requires a string, not {type(self.literal).__name__}"
                )
            return self.literal in field_value

        if isinstance(field_value, (list, tuple)):
            return any(_is_strictly_equal(element, self.literal) for element in field_value)

        raise FilterEvaluationError(
            f"Operator 'contains' does not support field '{'.'.join(self.field_path)}' "
            f"of type {type(field_value).__name__}"
        )


def _resolve_field(record: Record, field_path: FieldPath) -> Any:
    """Return the value at `field_path`, or `_MISSING` if any step is absent."""
    current_value: Any = record

    for field_name in field_path:
        if not isinstance(current_value, Mapping) or field_name not in current_value:
            return _MISSING
        current_value = current_value[field_name]

    return current_value


def _is_strictly_equal(field_value: Any, literal: ScalarLiteral) -> bool:
    """Compare like `==`, except that booleans equal only booleans."""
    if isinstance(field_value, bool) != isinstance(literal, bool):
        return False

    return bool(field_value == literal)


def _is_number(candidate: object) -> bool:
    return isinstance(candidate, (int, float)) and not isinstance(candidate, bool)
