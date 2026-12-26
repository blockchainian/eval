from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Final, TypeAlias, TypeGuard

from filter_dsl.ast import (
    AndExpression,
    FilterExpression,
    MembershipComparison,
    NotExpression,
    OrExpression,
    ScalarComparison,
    ScalarOperator,
    ScalarValue,
)
from filter_dsl.errors import FilterEvaluationError

_MISSING: Final[object] = object()


@dataclass(frozen=True, slots=True)
class _NegateContinuation:
    pass


@dataclass(frozen=True, slots=True)
class _AndContinuation:
    right: FilterExpression


@dataclass(frozen=True, slots=True)
class _OrContinuation:
    right: FilterExpression


_NEGATE_CONTINUATION: Final[_NegateContinuation] = _NegateContinuation()
_Continuation: TypeAlias = _NegateContinuation | _AndContinuation | _OrContinuation


def _is_numeric(candidate: object) -> TypeGuard[int | float]:
    return isinstance(candidate, (int, float)) and not isinstance(candidate, bool)


def resolve_field_value(
    record: Mapping[str, object],
    field_path: tuple[str, ...],
) -> object:
    """Resolve a dotted field path across nested mappings, returning `_MISSING` if absent."""
    current: object = record
    for segment in field_path:
        if not isinstance(current, Mapping):
            return _MISSING

        current = current.get(segment, _MISSING)
        if current is _MISSING:
            return _MISSING

    return current


def values_strictly_equal(left: object, right: object) -> bool:
    """Compare two values for equality without treating booleans as numbers."""
    if isinstance(left, bool) or isinstance(right, bool):
        return isinstance(left, bool) and isinstance(right, bool) and left == right

    return bool(left == right)


def _evaluate_ordering(
    operator: ScalarOperator,
    field_value: object,
    literal: ScalarValue,
) -> bool:
    if _is_numeric(field_value) and _is_numeric(literal):
        if operator is ScalarOperator.LT:
            return field_value < literal
        if operator is ScalarOperator.LE:
            return field_value <= literal
        if operator is ScalarOperator.GT:
            return field_value > literal
        if operator is ScalarOperator.GE:
            return field_value >= literal

    if isinstance(field_value, str) and isinstance(literal, str):
        if operator is ScalarOperator.LT:
            return field_value < literal
        if operator is ScalarOperator.LE:
            return field_value <= literal
        if operator is ScalarOperator.GT:
            return field_value > literal
        if operator is ScalarOperator.GE:
            return field_value >= literal

    raise FilterEvaluationError(
        f"Operator '{operator.value}' requires both operands to be numbers or both to be strings, "
        f"got {type(field_value).__name__} and {type(literal).__name__}"
    )


def _evaluate_containment(field_value: object, literal: ScalarValue) -> bool:
    if isinstance(field_value, str):
        if not isinstance(literal, str):
            raise FilterEvaluationError(
                f"Operator 'contains' on a string field requires a string literal, "
                f"got {type(literal).__name__}"
            )
        return literal in field_value

    if isinstance(field_value, (list, tuple)):
        return any(values_strictly_equal(element, literal) for element in field_value)

    raise FilterEvaluationError(
        f"Operator 'contains' requires a string, list, or tuple field, "
        f"got {type(field_value).__name__}"
    )


def evaluate_scalar_comparison(
    comparison: ScalarComparison,
    record: Mapping[str, object],
) -> bool:
    """Evaluate a scalar comparison node against a record."""
    field_value = resolve_field_value(record, comparison.field_path)
    operator = comparison.operator

    if field_value is _MISSING:
        return operator is ScalarOperator.NE

    if operator is ScalarOperator.EQ:
        return values_strictly_equal(field_value, comparison.literal)

    if operator is ScalarOperator.NE:
        return not values_strictly_equal(field_value, comparison.literal)

    if operator is ScalarOperator.CONTAINS:
        return _evaluate_containment(field_value, comparison.literal)

    return _evaluate_ordering(operator, field_value, comparison.literal)


def evaluate_membership_comparison(
    comparison: MembershipComparison,
    record: Mapping[str, object],
) -> bool:
    """Evaluate a membership (`in`) comparison node against a record."""
    field_value = resolve_field_value(record, comparison.field_path)
    if field_value is _MISSING:
        return False

    return any(
        values_strictly_equal(field_value, candidate)
        for candidate in comparison.candidates
    )


def evaluate_expression(
    expression: FilterExpression,
    record: Mapping[str, object],
) -> bool:
    """Evaluate a parsed filter expression iteratively against a mapping record."""
    continuations: list[_Continuation] = []
    current: FilterExpression = expression

    while True:
        while True:
            if isinstance(current, NotExpression):
                continuations.append(_NEGATE_CONTINUATION)
                current = current.operand
            elif isinstance(current, AndExpression):
                continuations.append(_AndContinuation(current.right))
                current = current.left
            elif isinstance(current, OrExpression):
                continuations.append(_OrContinuation(current.right))
                current = current.left
            else:
                break

        if isinstance(current, ScalarComparison):
            result = evaluate_scalar_comparison(current, record)
        elif isinstance(current, MembershipComparison):
            result = evaluate_membership_comparison(current, record)
        else:
            raise FilterEvaluationError(
                f"Unsupported filter expression: {type(current).__name__}"
            )

        has_next_branch = False
        while continuations:
            frame = continuations.pop()
            if isinstance(frame, _NegateContinuation):
                result = not result
            elif isinstance(frame, _AndContinuation):
                if result:
                    current = frame.right
                    has_next_branch = True
                    break
            elif isinstance(frame, _OrContinuation):
                if not result:
                    current = frame.right
                    has_next_branch = True
                    break

        if not has_next_branch:
            return result
