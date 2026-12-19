"""Evaluation of filter ASTs against mapping records."""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any

from .ast_nodes import BinaryExpr, ComparisonExpr, Expr, FieldRef, ListLiteral, UnaryExpr
from .errors import EvalError
from .parser import parse


class _Missing:
    def __repr__(self) -> str:
        return "MISSING"


_MISSING = _Missing()

_ORDERING_OPERATORS = frozenset({"<", "<=", ">", ">="})


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    """Return whether ``record`` satisfies ``expr``."""
    match expr:
        case BinaryExpr(operator="AND", left=left, right=right):
            return evaluate(left, record) and evaluate(right, record)
        case BinaryExpr(operator="OR", left=left, right=right):
            return evaluate(left, record) or evaluate(right, record)
        case UnaryExpr(operator="NOT", operand=operand):
            return not evaluate(operand, record)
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
    """Parse ``source`` once into a reusable filter."""
    return CompiledFilter(source, parse(source))


def _evaluate_comparison(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    actual = _resolve(expr.field, record)
    operator = expr.operator

    if actual is _MISSING:
        return operator == "!="

    if isinstance(expr.value, ListLiteral):
        if operator != "in":
            raise EvalError(f"Operator {operator!r} does not accept a list")
        return any(_strict_equal(actual, item.value) for item in expr.value.items)

    expected = expr.value.value

    if operator == "==":
        return _strict_equal(actual, expected)
    if operator == "!=":
        return not _strict_equal(actual, expected)
    if operator in _ORDERING_OPERATORS:
        return _compare_ordered(operator, actual, expected)
    if operator == "contains":
        return _contains(actual, expected)
    raise EvalError(f"Unsupported operator {operator!r}")


def _resolve(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current: Any = record
    for key in field.path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]
    return current


def _strict_equal(left: Any, right: Any) -> bool:
    if isinstance(left, bool) or isinstance(right, bool):
        return isinstance(left, bool) and isinstance(right, bool) and left == right
    return bool(left == right)


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _compare_ordered(operator: str, left: Any, right: Any) -> bool:
    comparable = (_is_number(left) and _is_number(right)) or (
        isinstance(left, str) and isinstance(right, str)
    )
    if not comparable:
        raise EvalError(
            f"Cannot order {type(left).__name__} {operator} {type(right).__name__}"
        )

    if operator == "<":
        return left < right
    if operator == "<=":
        return left <= right
    if operator == ">":
        return left > right
    return left >= right


def _contains(container: Any, needle: Any) -> bool:
    if isinstance(container, str):
        if not isinstance(needle, str):
            raise EvalError(f"Cannot search str for {type(needle).__name__}")
        return needle in container

    if isinstance(container, (list, tuple)):
        return any(_strict_equal(item, needle) for item in container)

    raise EvalError(f"Operator 'contains' does not apply to {type(container).__name__}")
