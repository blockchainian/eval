"""Evaluate immutable filter expressions against records."""

from collections.abc import Mapping
from operator import ge, gt, le, lt
from typing import Any, TypeGuard

from ._syntax import Boolean, Comparison, Expression, Negation, Scalar
from .errors import FilterEvaluationError

_ORDERING = {"<": lt, "<=": le, ">": gt, ">=": ge}


def _is_numeric(value: object) -> TypeGuard[int | float]:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _equals(value: object, literal: Scalar) -> bool:
    if literal is None or isinstance(literal, bool):
        return value is literal
    if isinstance(literal, str):
        return isinstance(value, str) and bool(value == literal)
    return _is_numeric(value) and bool(value == literal)


def _compare(expression: Comparison, record: Mapping[Any, object]) -> bool:
    operator = expression.operator
    value: object = record
    for key in expression.path:
        if not isinstance(value, Mapping) or key not in value:
            return operator == "!="
        value = value[key]

    operand = expression.operand
    if isinstance(operand, tuple):
        return any(_equals(value, item) for item in operand)
    if operator == "==":
        return _equals(value, operand)
    if operator == "!=":
        return not _equals(value, operand)

    if operator == "contains":
        if isinstance(value, str) and isinstance(operand, str):
            return operand in value
        if isinstance(value, (list, tuple)):
            return any(_equals(item, operand) for item in value)
    else:
        order = _ORDERING[operator]
        if _is_numeric(value) and _is_numeric(operand):
            return bool(order(value, operand))
        if isinstance(value, str) and isinstance(operand, str):
            return bool(order(value, operand))

    path = ".".join(expression.path)
    raise FilterEvaluationError(
        f"Invalid operands for {operator!r} on {path!r}: "
        f"{type(value).__name__} and {type(operand).__name__}"
    )


def matches(expression: Expression, record: Mapping[Any, object]) -> bool:
    pending: list[Boolean | Negation] = []
    while True:
        # Descend to the next comparison without touching any right operands.
        while not isinstance(expression, Comparison):
            pending.append(expression)
            if isinstance(expression, Negation):
                expression = expression.operand
            else:
                expression = expression.left

        result = _compare(expression, record)
        while pending:
            parent = pending.pop()
            if isinstance(parent, Negation):
                result = not result
            elif result == (parent.operator == "and"):
                expression = parent.right
                break
        else:
            return result
