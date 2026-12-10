"""Resolve fields and evaluate expressions against a record."""

import operator
from collections.abc import Mapping
from typing import Any, TypeAlias, TypeGuard

from ._lexer import _Scalar
from ._parser import _Binary, _Comparison, _Expression, _Not
from .errors import FilterEvaluationError

_Record: TypeAlias = Mapping[Any, object]
_MISSING = object()
_ORDER = {
    "<": operator.lt,
    "<=": operator.le,
    ">": operator.gt,
    ">=": operator.ge,
}


def _resolve(record: _Record, path: tuple[str, ...]) -> object:
    value: object = record
    for key in path:
        if not isinstance(value, Mapping) or key not in value:
            return _MISSING
        value = value[key]

    return value


def _is_number(value: object) -> TypeGuard[int | float]:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _equal(left: object, right: _Scalar) -> bool:
    if right is None or isinstance(right, bool):
        return left is right
    if isinstance(right, str):
        return isinstance(left, str) and left == right
    return _is_number(left) and left == right


def _compare(comparison: _Comparison, record: _Record) -> bool:
    left = _resolve(record, comparison.path)
    op = comparison.operator
    right = comparison.right

    if left is _MISSING:
        return op == "!="

    if op == "IN":
        assert isinstance(right, tuple)
        return any(_equal(left, item) for item in right)

    assert not isinstance(right, tuple)
    if op == "==":
        return _equal(left, right)
    if op == "!=":
        return not _equal(left, right)

    if op == "CONTAINS":
        if isinstance(left, (list, tuple)):
            return any(_equal(item, right) for item in left)
        if isinstance(left, str) and isinstance(right, str):
            return right in left
        raise FilterEvaluationError("CONTAINS requires a list, a tuple, or two strings")

    if (_is_number(left) and _is_number(right)) or (
        isinstance(left, str) and isinstance(right, str)
    ):
        return _ORDER[op](left, right)

    raise FilterEvaluationError(f"{op} requires two numbers or two strings")


def _evaluate(expression: _Expression, record: _Record) -> bool:
    pending: list[_Not | _Binary] = []
    node = expression

    while True:
        while not isinstance(node, _Comparison):
            pending.append(node)
            node = node.operand if isinstance(node, _Not) else node.left

        result = _compare(node, record)
        while pending:
            parent = pending.pop()
            if isinstance(parent, _Not):
                result = not result
            elif result == (parent.operator == "AND"):
                node = parent.right
                break
        else:
            return result
