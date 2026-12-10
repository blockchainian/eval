"""Parse and evaluate query filters over Python mappings."""

from __future__ import annotations

import operator
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, TypeAlias, TypeVar

from ._errors import FilterError, FilterEvaluationError, FilterSyntaxError
from ._syntax import _Boolean, _Comparison, _Expression, _Not, _Parser, _Scalar

__all__ = [
    "CompiledFilter",
    "FilterError",
    "FilterEvaluationError",
    "FilterSyntaxError",
    "compile_filter",
    "evaluate_filter",
]

_Mapping: TypeAlias = Mapping[Any, object]
_Record = TypeVar("_Record", bound=_Mapping)
_MISSING = object()
_ORDER = {"<": operator.lt, "<=": operator.le, ">": operator.gt, ">=": operator.ge}


@dataclass(frozen=True, slots=True, eq=False, repr=False)
class CompiledFilter:
    """An immutable expression created by :func:`compile_filter`."""

    _root: _Expression

    def matches(self, record: _Mapping) -> bool:
        """Test whether the expression matches a record."""
        node = self._root
        pending: list[_Boolean | _Not] = []

        while True:
            if isinstance(node, _Not):
                pending.append(node)
                node = node.operand
                continue
            if isinstance(node, _Boolean):
                pending.append(node)
                node = node.left
                continue

            result = _compare(node, record)
            while pending:
                parent = pending.pop()
                if isinstance(parent, _Not):
                    result = not result
                elif (parent.operator == "and" and result) or (
                    parent.operator == "or" and not result
                ):
                    node = parent.right
                    break
            else:
                return result

    def filter(self, records: Iterable[_Record]) -> list[_Record]:
        """Return the matching records in input order."""
        return [record for record in records if self.matches(record)]


def compile_filter(expression: str) -> CompiledFilter:
    """Parse an expression once for reuse across records."""
    return CompiledFilter(_Parser(expression).parse())


def evaluate_filter(expression: str, record: _Mapping) -> bool:
    """Parse an expression and evaluate it against one record."""
    return compile_filter(expression).matches(record)


def _resolve(record: _Mapping, path: tuple[str, ...]) -> object:
    value: object = record
    for key in path:
        if not isinstance(value, Mapping) or key not in value:
            return _MISSING
        value = value[key]

    return value


def _is_number(value: object) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _equals(value: object, literal: _Scalar) -> bool:
    if literal is None or isinstance(literal, bool):
        return value is literal
    if isinstance(literal, str):
        return isinstance(value, str) and bool(value == literal)
    return _is_number(value) and bool(value == literal)


def _compare(comparison: _Comparison, record: _Mapping) -> bool:
    value = _resolve(record, comparison.path)
    operation = comparison.operator
    if value is _MISSING:
        return operation == "!="

    operand = comparison.operand
    if isinstance(operand, tuple):
        return any(_equals(value, element) for element in operand)
    if operation == "==":
        return _equals(value, operand)
    if operation == "!=":
        return not _equals(value, operand)

    if operation == "contains":
        if isinstance(value, (list, tuple)):
            return any(_equals(element, operand) for element in value)
        if isinstance(value, str):
            if isinstance(operand, str):
                return operand in value
            raise FilterEvaluationError("'contains' requires a string literal when the field is a string")
        raise FilterEvaluationError("'contains' requires a string, list, or tuple field")

    if (isinstance(value, str) and isinstance(operand, str)) or (
        _is_number(value) and _is_number(operand)
    ):
        return bool(_ORDER[operation](value, operand))

    raise FilterEvaluationError(f"{operation!r} requires two numbers or two strings")
