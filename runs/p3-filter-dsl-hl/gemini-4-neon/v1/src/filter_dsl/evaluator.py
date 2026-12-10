from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from .ast import (
    AndExpr,
    ComparisonExpr,
    ComparisonOp,
    Expr,
    InExpr,
    NotExpr,
    OrExpr,
    ScalarValue,
)
from .errors import FilterEvalError

_MISSING: object = object()


def strict_equal(left: Any, right: Any) -> bool:
    """Compare two values with strict bool vs numeric semantics."""
    if isinstance(left, bool) or isinstance(right, bool):
        return isinstance(left, bool) and isinstance(right, bool) and left is right
    return bool(left == right)


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _resolve_field(record: Mapping[str, Any], path: tuple[str, ...]) -> Any:
    current: Any = record
    for segment in path:
        if not isinstance(current, Mapping) or segment not in current:
            return _MISSING
        current = current[segment]
    return current


def _eval_ordering(op: ComparisonOp, left: Any, right: ScalarValue) -> bool:
    both_numbers = _is_number(left) and _is_number(right)
    both_strings = isinstance(left, str) and isinstance(right, str)
    if not (both_numbers or both_strings):
        raise FilterEvalError(
            f"Operator '{op.value}' is not supported between "
            f"{type(left).__name__} and {type(right).__name__}"
        )

    if op is ComparisonOp.LT:
        return bool(left < right)
    if op is ComparisonOp.LE:
        return bool(left <= right)
    if op is ComparisonOp.GT:
        return bool(left > right)
    return bool(left >= right)


def _eval_contains(left: Any, right: ScalarValue) -> bool:
    if isinstance(left, str):
        if not isinstance(right, str):
            raise FilterEvalError(
                f"Operator 'contains' on str requires str operand, got {type(right).__name__}"
            )
        return right in left

    if isinstance(left, (list, tuple)):
        return any(strict_equal(item, right) for item in left)

    raise FilterEvalError(
        f"Operator 'contains' is not supported for field type {type(left).__name__}"
    )


def _eval_comparison(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    value = _resolve_field(record, expr.path)
    op = expr.op

    if value is _MISSING:
        return op is ComparisonOp.NE

    if op is ComparisonOp.EQ:
        return strict_equal(value, expr.value)
    if op is ComparisonOp.NE:
        return not strict_equal(value, expr.value)
    if op is ComparisonOp.CONTAINS:
        return _eval_contains(value, expr.value)
    return _eval_ordering(op, value, expr.value)


def evaluate_expr(expr: Expr, record: Mapping[str, Any]) -> bool:
    """Evaluate a parsed filter AST against a mapping record."""
    if isinstance(expr, ComparisonExpr):
        return _eval_comparison(expr, record)
    if isinstance(expr, InExpr):
        value = _resolve_field(record, expr.path)
        if value is _MISSING:
            return False
        return any(strict_equal(value, item) for item in expr.values)
    if isinstance(expr, NotExpr):
        return not evaluate_expr(expr.operand, record)
    if isinstance(expr, AndExpr):
        return evaluate_expr(expr.left, record) and evaluate_expr(expr.right, record)
    return evaluate_expr(expr.left, record) or evaluate_expr(expr.right, record)
