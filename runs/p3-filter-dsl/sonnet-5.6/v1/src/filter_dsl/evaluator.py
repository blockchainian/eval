"""Evaluation of filter ASTs against mapping records."""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any

from .ast_nodes import (
    BinaryExpr,
    ComparisonExpr,
    Expr,
    FieldRef,
    ListLiteral,
    UnaryExpr,
)
from .errors import EvalError
from .parser import parse

_MISSING = object()


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    """Evaluate an AST against a record, short-circuiting AND and OR.

    An explicit stack replaces recursion so deep ASTs cannot overflow.
    """
    pending: list[UnaryExpr | BinaryExpr] = []
    node: Expr = expr

    while True:
        # Descend to the leftmost comparison.
        while not isinstance(node, ComparisonExpr):
            pending.append(node)
            node = node.operand if isinstance(node, UnaryExpr) else node.left

        result = _evaluate_comparison(node, record)

        # Unwind until a right-hand operand still needs evaluating.
        while pending:
            parent = pending.pop()
            if isinstance(parent, UnaryExpr):
                result = not result
            elif result == (parent.operator == "AND"):
                node = parent.right
                break
        else:
            return result


@dataclass(frozen=True)
class CompiledFilter:
    """A parsed filter that can be applied to many records."""

    source: str
    ast: Expr

    def matches(self, record: Mapping[str, Any]) -> bool:
        return evaluate(self.ast, record)

    def filter_records(
        self, records: Iterable[Mapping[str, Any]]
    ) -> list[Mapping[str, Any]]:
        return [record for record in records if self.matches(record)]


def compile_filter(source: str) -> CompiledFilter:
    return CompiledFilter(source=source, ast=parse(source))


def _resolve_field(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current: Any = record
    for key in field.path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]
    return current


def _evaluate_comparison(
    comparison: ComparisonExpr, record: Mapping[str, Any]
) -> bool:
    operator = comparison.operator
    actual = _resolve_field(comparison.field, record)
    if actual is _MISSING:
        return operator == "!="

    if isinstance(comparison.value, ListLiteral):
        return any(
            _strictly_equals(actual, item.value) for item in comparison.value.items
        )

    expected = comparison.value.value
    if operator == "==":
        return _strictly_equals(actual, expected)
    if operator == "!=":
        return not _strictly_equals(actual, expected)
    if operator == "contains":
        return _contains(actual, expected)
    return _compare_order(actual, operator, expected)


def _strictly_equals(actual: Any, expected: Any) -> bool:
    if isinstance(actual, bool) != isinstance(expected, bool):
        return False
    return bool(actual == expected)


def _is_number(candidate: Any) -> bool:
    return isinstance(candidate, (int, float)) and not isinstance(candidate, bool)


def _compare_order(actual: Any, operator: str, expected: Any) -> bool:
    both_numbers = _is_number(actual) and _is_number(expected)
    both_strings = isinstance(actual, str) and isinstance(expected, str)
    if not (both_numbers or both_strings):
        raise EvalError(
            f"cannot apply {operator!r} to "
            f"{type(actual).__name__} and {type(expected).__name__}"
        )

    if operator == "<":
        return actual < expected
    if operator == "<=":
        return actual <= expected
    if operator == ">":
        return actual > expected
    if operator == ">=":
        return actual >= expected
    raise EvalError(f"unknown operator {operator!r}")


def _contains(actual: Any, expected: Any) -> bool:
    if isinstance(actual, str):
        if not isinstance(expected, str):
            raise EvalError("'contains' on a string requires a string value")
        return expected in actual
    if isinstance(actual, (list, tuple)):
        return any(_strictly_equals(element, expected) for element in actual)
    raise EvalError(f"'contains' is not supported for {type(actual).__name__}")
