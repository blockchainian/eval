"""Evaluate a filter syntax tree against a mapping record."""

from collections.abc import Callable, Mapping
from operator import ge, gt, le, lt

from filter_dsl.errors import FilterEvaluationError
from filter_dsl.nodes import And, Comparison, Expression, Not, Operator, Or, Scalar

_MISSING = object()

_ORDERINGS: dict[Operator, Callable[[object, object], bool]] = {
    Operator.LT: lt,
    Operator.LE: le,
    Operator.GT: gt,
    Operator.GE: ge,
}


def evaluate_expression(expression: Expression, record: Mapping[str, object]) -> bool:
    """Return whether `record` satisfies `expression`, short-circuiting AND/OR."""
    match expression:
        case Comparison():
            return _compare(expression, record)
        case Not(operand):
            return not evaluate_expression(operand, record)
        case And(left, right):
            return evaluate_expression(left, record) and evaluate_expression(right, record)
        case Or(left, right):
            return evaluate_expression(left, record) or evaluate_expression(right, record)


def _resolve(path: tuple[str, ...], record: Mapping[str, object]) -> object:
    value: object = record
    for key in path:
        if not isinstance(value, Mapping) or key not in value:
            return _MISSING
        value = value[key]

    return value


def _compare(comparison: Comparison, record: Mapping[str, object]) -> bool:
    value = _resolve(comparison.path, record)
    operator = comparison.operator
    operand = comparison.operand

    if value is _MISSING:
        return operator is Operator.NE

    match operator:
        case Operator.EQ:
            return _equals(value, operand)
        case Operator.NE:
            return not _equals(value, operand)
        case Operator.IN:
            assert isinstance(operand, tuple)
            return any(_equals(value, item) for item in operand)
        case Operator.CONTAINS:
            return _contains(value, operand)

    _check_orderable(value, operand, operator)

    return _ORDERINGS[operator](value, operand)


def _equals(left: object, right: object) -> bool:
    if isinstance(left, bool) or isinstance(right, bool):
        return isinstance(left, bool) and isinstance(right, bool) and left == right

    return left == right


def _is_number(value: object) -> bool:
    return isinstance(value, int | float) and not isinstance(value, bool)


def _check_orderable(left: object, right: object, operator: Operator) -> None:
    if _is_number(left) and _is_number(right):
        return
    if isinstance(left, str) and isinstance(right, str):
        return

    raise FilterEvaluationError(
        f"cannot apply '{operator.value}' to {type(left).__name__} and {type(right).__name__}"
    )


def _contains(value: object, operand: Scalar | tuple[Scalar, ...]) -> bool:
    if isinstance(value, str):
        if not isinstance(operand, str):
            raise FilterEvaluationError(
                f"cannot apply 'contains' to str and {type(operand).__name__}"
            )
        return operand in value

    if isinstance(value, list | tuple):
        return any(_equals(item, operand) for item in value)

    raise FilterEvaluationError(
        f"cannot apply 'contains' to {type(value).__name__} and {type(operand).__name__}"
    )
