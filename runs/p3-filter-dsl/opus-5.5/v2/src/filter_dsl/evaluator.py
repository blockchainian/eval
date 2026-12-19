"""Evaluator for filter DSL expression trees."""

import operator
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass
from typing import Any

from .ast_nodes import BinaryExpr, ComparisonExpr, Expr, ListLiteral, UnaryExpr
from .errors import EvalError
from .parser import parse

_MISSING: Any = object()

_ORDERING_OPERATORS: dict[str, Callable[[Any, Any], bool]] = {
    "<": operator.lt,
    "<=": operator.le,
    ">": operator.gt,
    ">=": operator.ge,
}


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    """Evaluate `expr` against `record` with short-circuit boolean logic."""
    match expr:
        case UnaryExpr():
            return not evaluate(expr.operand, record)
        case BinaryExpr(operator="AND"):
            return evaluate(expr.left, record) and evaluate(expr.right, record)
        case BinaryExpr(operator="OR"):
            return evaluate(expr.left, record) or evaluate(expr.right, record)
        case ComparisonExpr():
            return _evaluate_comparison(expr, record)
    raise EvalError(f"Unsupported expression: {expr!r}")


@dataclass(frozen=True)
class CompiledFilter:
    source: str
    ast: Expr

    def matches(self, record: Mapping[str, Any]) -> bool:
        return evaluate(self.ast, record)

    def filter_records(self, records: Iterable[Mapping[str, Any]]) -> list[Mapping[str, Any]]:
        return [record for record in records if self.matches(record)]


def compile_filter(source: str) -> CompiledFilter:
    """Parse `source` once into a reusable filter."""
    return CompiledFilter(source, parse(source))


def _evaluate_comparison(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    actual = _resolve(expr.field.path, record)
    op = expr.operator

    if actual is _MISSING:
        return op == "!="

    if isinstance(expr.value, ListLiteral):
        return any(_strict_equals(actual, item.value) for item in expr.value.items)

    expected = expr.value.value
    if op == "==":
        return _strict_equals(actual, expected)
    if op == "!=":
        return not _strict_equals(actual, expected)
    if op == "contains":
        return _contains(actual, expected)
    return _compare_ordered(op, actual, expected)


def _resolve(path: tuple[str, ...], record: Mapping[str, Any]) -> Any:
    current: Any = record
    for key in path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]
    return current


def _strict_equals(left: Any, right: Any) -> bool:
    if isinstance(left, bool) or isinstance(right, bool):
        return isinstance(left, bool) and isinstance(right, bool) and left == right
    return left == right


def _is_number(value: Any) -> bool:
    return isinstance(value, int | float) and not isinstance(value, bool)


def _compare_ordered(op: str, left: Any, right: Any) -> bool:
    both_numbers = _is_number(left) and _is_number(right)
    both_strings = isinstance(left, str) and isinstance(right, str)
    if not (both_numbers or both_strings):
        raise EvalError(
            f"Cannot order {type(left).__name__} {op} {type(right).__name__}"
        )
    return _ORDERING_OPERATORS[op](left, right)


def _contains(container: Any, item: Any) -> bool:
    if isinstance(container, str):
        if not isinstance(item, str):
            raise EvalError(f"Cannot check str contains {type(item).__name__}")
        return item in container

    if isinstance(container, list | tuple):
        return any(_strict_equals(element, item) for element in container)

    raise EvalError(f"Cannot apply contains to {type(container).__name__}")
