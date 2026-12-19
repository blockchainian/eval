"""Evaluation of a syntax tree against a mapping record."""

from collections.abc import Callable, Mapping
from enum import Enum
from operator import ge, gt, le, lt
from typing import Any, assert_never

from .errors import FilterEvaluationError
from .nodes import And, Comparison, Expression, Not, Operator, Or, Scalar


class _Missing(Enum):
    """Marker for a field path that does not resolve, distinct from None."""

    MISSING = "missing"


_MISSING = _Missing.MISSING

_ORDERINGS: dict[Operator, Callable[[Any, Any], bool]] = {
    Operator.LT: lt,
    Operator.LE: le,
    Operator.GT: gt,
    Operator.GE: ge,
}


def resolve_field(record: Mapping[str, object], path: tuple[str, ...]) -> object:
    """Walk a dotted path through nested mappings, returning _MISSING if it breaks."""
    current: object = record
    for key in path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]
    return current


def strict_equals(left: object, right: object) -> bool:
    """Equality where bool never equals int or float."""
    if isinstance(left, bool) or isinstance(right, bool):
        return isinstance(left, bool) and isinstance(right, bool) and left == right
    return bool(left == right)


def _is_number(value: object) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _compare_order(operator: Operator, value: object, operand: Scalar) -> bool:
    both_numbers = _is_number(value) and _is_number(operand)
    both_strings = isinstance(value, str) and isinstance(operand, str)
    if not (both_numbers or both_strings):
        raise FilterEvaluationError(
            f"Cannot order {type(value).__name__} against {type(operand).__name__}"
        )

    return _ORDERINGS[operator](value, operand)


def _contains(value: object, operand: Scalar) -> bool:
    if isinstance(value, str):
        if not isinstance(operand, str):
            raise FilterEvaluationError(
                f"Cannot search a str for {type(operand).__name__}"
            )
        return operand in value
    if isinstance(value, (list, tuple)):
        return any(strict_equals(item, operand) for item in value)
    raise FilterEvaluationError(
        f"'contains' requires a str, list or tuple field, got {type(value).__name__}"
    )


def _evaluate_comparison(comparison: Comparison, record: Mapping[str, object]) -> bool:
    value = resolve_field(record, comparison.path)
    operator = comparison.operator
    operand = comparison.operand

    if value is _MISSING:
        return operator is Operator.NE

    if isinstance(operand, tuple):
        return any(strict_equals(value, item) for item in operand)

    match operator:
        case Operator.EQ:
            return strict_equals(value, operand)
        case Operator.NE:
            return not strict_equals(value, operand)
        case Operator.CONTAINS:
            return _contains(value, operand)
        case _:
            return _compare_order(operator, value, operand)


def evaluate_expression(expression: Expression, record: Mapping[str, object]) -> bool:
    """Evaluate a syntax tree against a record with short-circuit AND/OR."""
    match expression:
        case Comparison():
            return _evaluate_comparison(expression, record)
        case Not(operand):
            return not evaluate_expression(operand, record)
        case And(left, right):
            return evaluate_expression(left, record) and evaluate_expression(right, record)
        case Or(left, right):
            return evaluate_expression(left, record) or evaluate_expression(right, record)
        case _:
            assert_never(expression)
