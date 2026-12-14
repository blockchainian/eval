import operator
from collections.abc import Mapping
from typing import TypeAlias

from .errors import FilterEvaluationError
from .lexer import Scalar
from .parser import Comparison, Expression, Junction, Negation

Record: TypeAlias = Mapping[str, object]
_MISSING = object()
_ORDER = {"<": operator.lt, "<=": operator.le, ">": operator.gt, ">=": operator.ge}


def _resolve(record: Record, path: tuple[str, ...]) -> object:
    value: object = record
    for key in path:
        if not isinstance(value, Mapping) or key not in value:
            return _MISSING
        value = value[key]

    return value


def _equal(value: object, literal: Scalar) -> bool:
    if isinstance(value, bool) != isinstance(literal, bool):
        return False

    return value == literal


def _contains(value: object, literal: Scalar) -> bool:
    if isinstance(value, str):
        if not isinstance(literal, str):
            raise FilterEvaluationError("String containment requires a string literal")
        return literal in value

    if isinstance(value, (list, tuple)):
        return any(_equal(item, literal) for item in value)

    raise FilterEvaluationError("Expected a string, list or tuple for contains")


def _is_number(value: object) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _compare(test: Comparison, record: Record) -> bool:
    value = _resolve(record, test.path)
    op = test.operator
    if value is _MISSING:
        return op == "!="

    right = test.operand
    if isinstance(right, tuple):
        return any(_equal(value, item) for item in right)
    if op == "==":
        return _equal(value, right)
    if op == "!=":
        return not _equal(value, right)
    if op == "contains":
        return _contains(value, right)

    if (_is_number(value) and _is_number(right)) or (
        isinstance(value, str) and isinstance(right, str)
    ):
        return _ORDER[op](value, right)

    raise FilterEvaluationError(f"{op} requires two numbers or two strings")


def matches(expression: Expression, record: Record) -> bool:
    if isinstance(expression, Negation):
        return not matches(expression.child, record)
    if isinstance(expression, Junction):
        results = (matches(child, record) for child in expression.children)
        return all(results) if expression.operator == "and" else any(results)

    return _compare(expression, record)
