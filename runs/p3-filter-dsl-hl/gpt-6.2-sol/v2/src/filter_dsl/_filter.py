from __future__ import annotations

import operator
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, TypeGuard, TypeVar, cast

from ._errors import FilterEvaluationError
from ._lexer import Scalar
from ._parser import Comparison, Expression, Junction, Negation, parse

_Record = Mapping[Any, object]
_RecordT = TypeVar("_RecordT", bound=_Record)
_MISSING = object()
_ORDERING = {"<": operator.lt, "<=": operator.le, ">": operator.gt, ">=": operator.ge}


def _resolve(record: _Record, path: tuple[str, ...]) -> object:
    value: object = record
    for key in path:
        if not isinstance(value, Mapping) or key not in value:
            return _MISSING
        value = value[key]
    return value


def _is_number(value: object) -> TypeGuard[int | float]:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _equals(left: object, right: Scalar) -> bool:
    if (isinstance(left, bool) and _is_number(right)) or (
        isinstance(right, bool) and _is_number(left)
    ):
        return False
    return bool(left == right)


def _compare(comparison: Comparison, record: _Record) -> bool:
    left = _resolve(record, comparison.path)
    operator = comparison.operator
    if left is _MISSING:
        return operator == "!="

    if operator == "IN":
        return any(_equals(left, item) for item in cast(tuple[Scalar, ...], comparison.right))

    right = cast(Scalar, comparison.right)
    if operator == "==":
        return _equals(left, right)
    if operator == "!=":
        return not _equals(left, right)
    if operator == "CONTAINS":
        if isinstance(left, str) and isinstance(right, str):
            return right in left
        if isinstance(left, (list, tuple)):
            return any(_equals(item, right) for item in left)
        if isinstance(left, str):
            raise FilterEvaluationError("CONTAINS on a string requires a string literal")
        raise FilterEvaluationError("CONTAINS requires a string, list, or tuple field")

    if (_is_number(left) and _is_number(right)) or (
        isinstance(left, str) and isinstance(right, str)
    ):
        return bool(_ORDERING[operator](left, right))
    raise FilterEvaluationError(f"{operator} requires two numbers or two strings")


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    """An immutable filter that can be reused across records."""

    _expression: Expression

    def matches(self, record: _Record) -> bool:
        """Return whether the record satisfies the filter."""
        expression = self._expression
        pending: list[Negation | Junction] = []
        while True:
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
                elif result == (parent.operator == "AND"):
                    expression = parent.right
                    break
            else:
                return result

    def filter(self, records: Iterable[_RecordT]) -> list[_RecordT]:
        """Return matching records in their original order."""
        return [record for record in records if self.matches(record)]


def compile_filter(expression: str) -> CompiledFilter:
    """Parse filter text into an immutable, reusable filter."""
    return CompiledFilter(parse(expression))


def evaluate(expression: str, record: _Record) -> bool:
    """Parse a filter expression and match it against one record."""
    return compile_filter(expression).matches(record)
