"""Evaluation of parsed filter expressions against mapping records."""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, Final

from .ast_nodes import BinaryExpr, ComparisonExpr, Expr, FieldRef, ListLiteral, Literal, UnaryExpr
from .errors import EvalError
from .parser import parse


class _Missing:
    def __repr__(self) -> str:
        return "MISSING"


_MISSING: Final = _Missing()


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    """Return whether ``record`` satisfies ``expr``."""
    if isinstance(expr, BinaryExpr):
        if expr.operator == "AND":
            return evaluate(expr.left, record) and evaluate(expr.right, record)
        if expr.operator == "OR":
            return evaluate(expr.left, record) or evaluate(expr.right, record)
        raise EvalError(f"Unknown binary operator {expr.operator!r}")

    if isinstance(expr, UnaryExpr):
        if expr.operator == "NOT":
            return not evaluate(expr.operand, record)
        raise EvalError(f"Unknown unary operator {expr.operator!r}")

    if isinstance(expr, ComparisonExpr):
        return _compare(expr, _resolve(expr.field, record))

    raise EvalError(f"Unsupported expression node {type(expr).__name__}")


@dataclass(frozen=True)
class CompiledFilter:
    source: str
    ast: Expr

    def matches(self, record: Mapping[str, Any]) -> bool:
        return evaluate(self.ast, record)

    def filter_records(self, records: Iterable[Mapping[str, Any]]) -> list[Mapping[str, Any]]:
        return [record for record in records if evaluate(self.ast, record)]


def compile_filter(source: str) -> CompiledFilter:
    """Parse ``source`` once into a reusable filter."""
    return CompiledFilter(source=source, ast=parse(source))


def _resolve(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current: Any = record
    for key in field.path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]
    return current


def _compare(expr: ComparisonExpr, actual: Any) -> bool:
    operator = expr.operator

    if operator == "in":
        if not isinstance(expr.value, ListLiteral):
            raise EvalError("'in' requires a list literal")
        if actual is _MISSING:
            return False
        return any(_strict_equals(actual, item.value) for item in expr.value.items)

    if not isinstance(expr.value, Literal):
        raise EvalError(f"{operator!r} requires a scalar literal")
    expected = expr.value.value

    if operator == "==":
        return actual is not _MISSING and _strict_equals(actual, expected)
    if operator == "!=":
        return actual is _MISSING or not _strict_equals(actual, expected)

    if operator not in ("<", "<=", ">", ">=", "contains"):
        raise EvalError(f"Unknown comparison operator {operator!r}")

    if actual is _MISSING:
        return False

    if operator == "contains":
        return _contains(actual, expected)
    return _order(actual, operator, expected)


def _strict_equals(left: Any, right: Any) -> bool:
    left_is_bool = isinstance(left, bool)
    right_is_bool = isinstance(right, bool)
    if left_is_bool or right_is_bool:
        return left_is_bool and right_is_bool and left == right
    return bool(left == right)


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _order(actual: Any, operator: str, expected: Any) -> bool:
    comparable = (_is_number(actual) and _is_number(expected)) or (
        isinstance(actual, str) and isinstance(expected, str)
    )
    if not comparable:
        raise EvalError(
            f"Cannot order {type(actual).__name__} {operator} {type(expected).__name__}"
        )

    if operator == "<":
        return actual < expected
    if operator == "<=":
        return actual <= expected
    if operator == ">":
        return actual > expected
    return actual >= expected


def _contains(actual: Any, expected: Any) -> bool:
    if isinstance(actual, str):
        if not isinstance(expected, str):
            raise EvalError(f"Cannot check str contains {type(expected).__name__}")
        return expected in actual

    if isinstance(actual, (list, tuple)):
        return any(_strict_equals(element, expected) for element in actual)

    raise EvalError(f"'contains' is not supported on {type(actual).__name__}")
