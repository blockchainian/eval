"""Evaluate filter expressions against mapping records."""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, Final

from .ast_nodes import (
    BinaryExpr,
    ComparisonExpr,
    Expr,
    FieldRef,
    ListLiteral,
    Literal,
    UnaryExpr,
)
from .errors import EvalError
from .parser import parse


class _Missing:
    """Marker type for a field path that does not resolve in a record."""

    _instance: _Missing | None = None

    def __new__(cls) -> _Missing:
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __repr__(self) -> str:
        return "MISSING"


_MISSING: Final[_Missing] = _Missing()

_ORDERING_OPERATORS: Final[frozenset[str]] = frozenset({"<", "<=", ">", ">="})


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    """Return whether ``record`` satisfies ``expr``.

    Raises ``EvalError`` on type mismatches the semantics forbid and on
    unknown operators or node types.
    """
    if isinstance(expr, ComparisonExpr):
        return _evaluate_comparison(expr, record)
    if isinstance(expr, UnaryExpr):
        if expr.operator == "NOT":
            return not evaluate(expr.operand, record)
        raise EvalError(f"Unknown unary operator: {expr.operator!r}")
    if isinstance(expr, BinaryExpr):
        if expr.operator == "AND":
            return evaluate(expr.left, record) and evaluate(expr.right, record)
        if expr.operator == "OR":
            return evaluate(expr.left, record) or evaluate(expr.right, record)
        raise EvalError(f"Unknown binary operator: {expr.operator!r}")
    raise EvalError(f"Unknown expression node: {type(expr).__name__}")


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
    """Parse ``source`` once and return a reusable ``CompiledFilter``."""
    return CompiledFilter(source=source, ast=parse(source))


def _resolve(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current: Any = record
    for key in field.path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]
    return current


def _strict_equals(left: Any, right: Any) -> bool:
    """Equality where ``bool`` never equals ``int`` or ``float``."""
    left_is_bool = isinstance(left, bool)
    right_is_bool = isinstance(right, bool)
    if left_is_bool or right_is_bool:
        return left_is_bool and right_is_bool and left == right
    return bool(left == right)


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _scalar_rhs(expr: ComparisonExpr) -> Literal:
    if not isinstance(expr.value, Literal):
        raise EvalError(f"Operator {expr.operator!r} requires a literal value")
    return expr.value


def _evaluate_comparison(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    operator = expr.operator
    actual = _resolve(expr.field, record)

    if operator == "==":
        expected = _scalar_rhs(expr).value
        return actual is not _MISSING and _strict_equals(actual, expected)
    if operator == "!=":
        expected = _scalar_rhs(expr).value
        return actual is _MISSING or not _strict_equals(actual, expected)
    if operator in _ORDERING_OPERATORS:
        expected = _scalar_rhs(expr).value
        if actual is _MISSING:
            return False
        return _compare_ordered(operator, actual, expected)
    if operator == "in":
        if not isinstance(expr.value, ListLiteral):
            raise EvalError("Operator 'in' requires a list value")
        if actual is _MISSING:
            return False
        return any(_strict_equals(actual, item.value) for item in expr.value.items)
    if operator == "contains":
        expected = _scalar_rhs(expr).value
        if actual is _MISSING:
            return False
        return _contains(actual, expected)
    raise EvalError(f"Unknown comparison operator: {operator!r}")


def _compare_ordered(operator: str, left: Any, right: Any) -> bool:
    comparable = (_is_number(left) and _is_number(right)) or (
        isinstance(left, str) and isinstance(right, str)
    )
    if not comparable:
        raise EvalError(
            f"Cannot order {type(left).__name__} and {type(right).__name__} "
            f"with {operator!r}"
        )
    if operator == "<":
        return bool(left < right)
    if operator == "<=":
        return bool(left <= right)
    if operator == ">":
        return bool(left > right)
    return bool(left >= right)


def _contains(container: Any, needle: Any) -> bool:
    if isinstance(container, str):
        if not isinstance(needle, str):
            raise EvalError(
                f"'contains' on a string requires a string, got {type(needle).__name__}"
            )
        return needle in container
    if isinstance(container, (list, tuple)):
        return any(_strict_equals(element, needle) for element in container)
    raise EvalError(f"'contains' is not supported on {type(container).__name__}")
