"""Resolve fields and evaluate parsed expressions."""

from collections.abc import Mapping
import operator
from typing import Any, TypeAlias, TypeGuard

from .errors import FilterEvaluationError
from .lexer import Scalar
from .parser import Boolean, Compare, Expression, Negate

Record: TypeAlias = Mapping[Any, object]

_MISSING = object()
_ORDERING = {"<": operator.lt, "<=": operator.le, ">": operator.gt, ">=": operator.ge}


def _resolve(record: Record, path: tuple[str, ...]) -> object:
    value: object = record
    for key in path:
        if not isinstance(value, Mapping) or key not in value:
            return _MISSING
        value = value[key]
    return value


def _is_number(value: object) -> TypeGuard[int | float]:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _equals(value: object, literal: Scalar) -> bool:
    if literal is None or isinstance(literal, bool):
        return value is literal
    if isinstance(literal, str):
        return isinstance(value, str) and value == literal
    return _is_number(value) and value == literal


def _compare(expression: Compare, record: Record) -> bool:
    value = _resolve(record, expression.path)
    operation = expression.operator
    if value is _MISSING:
        return operation == "!="

    operand = expression.operand
    if isinstance(operand, tuple):
        return any(_equals(value, item) for item in operand)
    if operation == "==":
        return _equals(value, operand)
    if operation == "!=":
        return not _equals(value, operand)
    if operation == "CONTAINS":
        if isinstance(value, str) and isinstance(operand, str):
            return operand in value
        if isinstance(value, (list, tuple)):
            return any(_equals(item, operand) for item in value)
        raise FilterEvaluationError(
            "CONTAINS requires a list, tuple, or two strings"
        )

    compare = _ORDERING[operation]
    if _is_number(value) and _is_number(operand):
        return compare(value, operand)
    if isinstance(value, str) and isinstance(operand, str):
        return compare(value, operand)
    raise FilterEvaluationError(f"{operation} requires two numbers or two strings")


def evaluate_expression(expression: Expression, record: Record) -> bool:
    parents: list[Boolean | Negate] = []
    while True:
        while not isinstance(expression, Compare):
            parents.append(expression)
            if isinstance(expression, Negate):
                expression = expression.operand
            else:
                expression = expression.left

        result = _compare(expression, record)
        while parents:
            parent = parents.pop()
            if isinstance(parent, Negate):
                result = not result
            elif result == (parent.operator == "AND"):
                expression = parent.right
                break
        else:
            return result
