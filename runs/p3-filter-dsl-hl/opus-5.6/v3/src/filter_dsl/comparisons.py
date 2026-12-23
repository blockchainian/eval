"""Comparisons between a record field and literals from the expression."""

from abc import ABC, abstractmethod
from collections.abc import Mapping
from dataclasses import dataclass
from enum import Enum
from typing import ClassVar, TypeAlias

from .errors import FilterEvaluationError

Scalar: TypeAlias = str | int | float | bool | None


class OrderingOperator(Enum):
    LESS = "<"
    LESS_OR_EQUAL = "<="
    GREATER = ">"
    GREATER_OR_EQUAL = ">="


@dataclass(frozen=True, slots=True)
class Comparison(ABC):
    """Tests the field at `field_path`; subclasses decide how to compare it."""

    result_when_missing: ClassVar[bool] = False

    field_path: tuple[str, ...]

    def evaluate(self, record: Mapping[str, object]) -> bool:
        current: object = record

        for field_name in self.field_path:
            if not isinstance(current, Mapping) or field_name not in current:
                return self.result_when_missing
            current = current[field_name]

        return self._compare(current)

    @abstractmethod
    def _compare(self, field_value: object) -> bool:
        """Compare a field value that is present in the record."""


@dataclass(frozen=True, slots=True)
class EqualComparison(Comparison):
    literal: Scalar

    def _compare(self, field_value: object) -> bool:
        return _strictly_equal(field_value, self.literal)


@dataclass(frozen=True, slots=True)
class NotEqualComparison(Comparison):
    result_when_missing: ClassVar[bool] = True

    literal: Scalar

    def _compare(self, field_value: object) -> bool:
        return not _strictly_equal(field_value, self.literal)


@dataclass(frozen=True, slots=True)
class OrderingComparison(Comparison):
    operator: OrderingOperator
    literal: Scalar

    def _compare(self, field_value: object) -> bool:
        if _is_number(field_value) and _is_number(self.literal):
            return self._compare_order(field_value, self.literal)

        if isinstance(field_value, str) and isinstance(self.literal, str):
            return self._compare_order(field_value, self.literal)

        raise FilterEvaluationError(
            f"'{self.operator.value}' requires two numbers or two strings, "
            f"got {_type_name(field_value)} and {_type_name(self.literal)}"
        )

    def _compare_order(self, left: object, right: object) -> bool:
        match self.operator:
            case OrderingOperator.LESS:
                return left < right  # type: ignore[operator]
            case OrderingOperator.LESS_OR_EQUAL:
                return left <= right  # type: ignore[operator]
            case OrderingOperator.GREATER:
                return left > right  # type: ignore[operator]
            case OrderingOperator.GREATER_OR_EQUAL:
                return left >= right  # type: ignore[operator]


@dataclass(frozen=True, slots=True)
class MembershipComparison(Comparison):
    literals: tuple[Scalar, ...]

    def _compare(self, field_value: object) -> bool:
        return any(_strictly_equal(field_value, literal) for literal in self.literals)


@dataclass(frozen=True, slots=True)
class ContainmentComparison(Comparison):
    literal: Scalar

    def _compare(self, field_value: object) -> bool:
        if isinstance(field_value, str):
            if not isinstance(self.literal, str):
                raise FilterEvaluationError(
                    "'contains' on a string requires a string literal, "
                    f"got {_type_name(self.literal)}"
                )
            return self.literal in field_value

        if isinstance(field_value, (list, tuple)):
            return any(_strictly_equal(element, self.literal) for element in field_value)

        raise FilterEvaluationError(
            "'contains' requires a string, list or tuple field, "
            f"got {_type_name(field_value)}"
        )


def _strictly_equal(field_value: object, literal: Scalar) -> bool:
    """Compare by value within one kind: null, boolean, number or string."""
    if literal is None:
        return field_value is None

    if isinstance(literal, bool):
        return isinstance(field_value, bool) and field_value == literal

    if isinstance(literal, str):
        return isinstance(field_value, str) and field_value == literal

    return _is_number(field_value) and field_value == literal


def _is_number(candidate: object) -> bool:
    return isinstance(candidate, (int, float)) and not isinstance(candidate, bool)


def _type_name(operand: object) -> str:
    return "null" if operand is None else type(operand).__name__
