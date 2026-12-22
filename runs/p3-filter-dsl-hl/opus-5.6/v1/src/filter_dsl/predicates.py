"""Immutable predicates that decide whether a record matches."""

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from enum import Enum
from typing import Any, Final, Protocol, TypeAlias

from .errors import FilterEvaluationError

Scalar: TypeAlias = str | int | float | bool | None


class Predicate(Protocol):
    def matches(self, record: Mapping[str, Any]) -> bool:
        """Return whether the record satisfies this predicate."""
        ...


# Field resolution


class _Missing(Enum):
    """Marks an absent field, which differs from a field holding None."""

    MISSING = "missing"


_MISSING: Final = _Missing.MISSING


@dataclass(frozen=True, slots=True)
class FieldPath:
    names: tuple[str, ...]

    def resolve(self, record: Mapping[str, Any]) -> Any:
        """Return the field value, or `_MISSING` when any step is absent."""
        current: Any = record
        for name in self.names:
            if not isinstance(current, Mapping) or name not in current:
                return _MISSING
            current = current[name]
        return current

    def __str__(self) -> str:
        return ".".join(self.names)


# Comparisons


def _equals_strictly(field_value: Any, literal: Scalar) -> bool:
    """Compare by value, but never treat a bool as a number."""
    if isinstance(field_value, bool) != isinstance(literal, bool):
        return False
    return bool(field_value == literal)


@dataclass(frozen=True, slots=True)
class Equality:
    field: FieldPath
    literal: Scalar

    def matches(self, record: Mapping[str, Any]) -> bool:
        field_value = self.field.resolve(record)
        if field_value is _MISSING:
            return False
        return _equals_strictly(field_value, self.literal)


@dataclass(frozen=True, slots=True)
class Ordering:
    field: FieldPath
    symbol: str
    compare: Callable[[Any, Any], bool]
    literal: Scalar

    def matches(self, record: Mapping[str, Any]) -> bool:
        field_value = self.field.resolve(record)
        if field_value is _MISSING:
            return False

        both_numbers = _is_number(field_value) and _is_number(self.literal)
        both_strings = isinstance(field_value, str) and isinstance(self.literal, str)
        if not both_numbers and not both_strings:
            raise FilterEvaluationError(
                f"'{self.symbol}' cannot order field '{self.field}' of type "
                f"{type(field_value).__name__} against {type(self.literal).__name__}"
            )
        return self.compare(field_value, self.literal)


def _is_number(operand: Any) -> bool:
    return isinstance(operand, (int, float)) and not isinstance(operand, bool)


@dataclass(frozen=True, slots=True)
class Membership:
    field: FieldPath
    literals: tuple[Scalar, ...]

    def matches(self, record: Mapping[str, Any]) -> bool:
        field_value = self.field.resolve(record)
        if field_value is _MISSING:
            return False
        return any(_equals_strictly(field_value, literal) for literal in self.literals)


@dataclass(frozen=True, slots=True)
class Containment:
    field: FieldPath
    literal: Scalar

    def matches(self, record: Mapping[str, Any]) -> bool:
        field_value = self.field.resolve(record)
        if field_value is _MISSING:
            return False

        if isinstance(field_value, str):
            if not isinstance(self.literal, str):
                raise FilterEvaluationError(
                    f"'contains' on string field '{self.field}' requires a string, "
                    f"not {type(self.literal).__name__}"
                )
            return self.literal in field_value

        if isinstance(field_value, (list, tuple)):
            return any(_equals_strictly(element, self.literal) for element in field_value)

        raise FilterEvaluationError(
            f"'contains' does not support field '{self.field}' of type "
            f"{type(field_value).__name__}"
        )


# Boolean logic


@dataclass(frozen=True, slots=True)
class Negation:
    operand: Predicate

    def matches(self, record: Mapping[str, Any]) -> bool:
        return not self.operand.matches(record)


@dataclass(frozen=True, slots=True)
class Conjunction:
    """Matches when all operands match; stops at the first that does not."""

    operands: tuple[Predicate, ...]

    def matches(self, record: Mapping[str, Any]) -> bool:
        return all(operand.matches(record) for operand in self.operands)


@dataclass(frozen=True, slots=True)
class Disjunction:
    """Matches when any operand matches; stops at the first that does."""

    operands: tuple[Predicate, ...]

    def matches(self, record: Mapping[str, Any]) -> bool:
        return any(operand.matches(record) for operand in self.operands)
