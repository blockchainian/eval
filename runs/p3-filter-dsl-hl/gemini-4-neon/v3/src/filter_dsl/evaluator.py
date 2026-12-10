from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Literal

from filter_dsl.ast_nodes import (
    AndExpr,
    ComparisonExpr,
    Expr,
    NotExpr,
    OrExpr,
)
from filter_dsl.errors import FilterEvaluationError

_MISSING = object()

_OrderingOp = Literal["<", "<=", ">", ">="]


def _resolve_field(record: Mapping[str, Any], path: tuple[str, ...]) -> Any:
    current: Any = record

    for key in path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]

    return current


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _equal_strict(left: Any, right: Any) -> bool:
    if isinstance(left, bool) or isinstance(right, bool):
        return isinstance(left, bool) and isinstance(right, bool) and left is right

    return bool(left == right)


def _compare_ordered(
    left: Any,
    right: Any,
    op: _OrderingOp,
    field_name: str,
) -> bool:
    both_numbers = _is_number(left) and _is_number(right)
    both_strings = isinstance(left, str) and isinstance(right, str)

    if not (both_numbers or both_strings):
        raise FilterEvaluationError(
            f"Cannot compare {type(left).__name__} and {type(right).__name__} "
            f"with '{op}' on field '{field_name}'"
        )

    if op == "<":
        return bool(left < right)
    if op == "<=":
        return bool(left <= right)
    if op == ">":
        return bool(left > right)
    return bool(left >= right)


def _evaluate_comparison(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    field_value = _resolve_field(record, expr.path)

    if field_value is _MISSING:
        return expr.op == "!="

    if expr.op == "==":
        return _equal_strict(field_value, expr.value)

    if expr.op == "!=":
        return not _equal_strict(field_value, expr.value)

    field_name = ".".join(expr.path)

    if expr.op in ("<", "<=", ">", ">="):
        return _compare_ordered(field_value, expr.value, expr.op, field_name)

    if expr.op == "in":
        if not isinstance(expr.value, tuple):
            raise FilterEvaluationError(
                f"Operator 'in' requires a tuple of values on field '{field_name}'"
            )
        return any(_equal_strict(field_value, item) for item in expr.value)

    if expr.op == "contains":
        if isinstance(field_value, str):
            if not isinstance(expr.value, str):
                raise FilterEvaluationError(
                    f"Operator 'contains' on str field '{field_name}' requires a str operand, "
                    f"got {type(expr.value).__name__}"
                )
            return expr.value in field_value

        if isinstance(field_value, (list, tuple)):
            return any(_equal_strict(item, expr.value) for item in field_value)

        raise FilterEvaluationError(
            f"Operator 'contains' is not supported for {type(field_value).__name__} "
            f"on field '{field_name}'"
        )

    raise FilterEvaluationError(f"Unsupported comparison operator: '{expr.op}'")


def evaluate_expr(expr: Expr, record: Mapping[str, Any]) -> bool:
    """Evaluate a parsed filter AST node against a mapping record."""
    if isinstance(expr, ComparisonExpr):
        return _evaluate_comparison(expr, record)

    if isinstance(expr, NotExpr):
        return not evaluate_expr(expr.operand, record)

    if isinstance(expr, AndExpr):
        if not evaluate_expr(expr.left, record):
            return False
        return evaluate_expr(expr.right, record)

    if isinstance(expr, OrExpr):
        if evaluate_expr(expr.left, record):
            return True
        return evaluate_expr(expr.right, record)

    raise FilterEvaluationError(f"Unsupported expression node: {type(expr).__name__}")
