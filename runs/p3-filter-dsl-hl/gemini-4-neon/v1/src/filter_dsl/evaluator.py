from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from filter_dsl.errors import FilterEvaluationError
from filter_dsl.nodes import (
    ComparisonExpr,
    Expr,
    InExpr,
    LogicalExpr,
    LogicalOp,
    NotExpr,
    ScalarOp,
    ScalarValue,
)

_MISSING: object = object()


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def resolve_field(record: Mapping[str, Any], path: tuple[str, ...]) -> Any:
    current: Any = record
    for segment in path:
        if not isinstance(current, Mapping) or segment not in current:
            return _MISSING
        current = current[segment]
    return current


def strict_equals(left: Any, right: ScalarValue) -> bool:
    if isinstance(right, bool):
        return isinstance(left, bool) and left is right

    if right is None:
        return left is None

    if isinstance(right, str):
        return isinstance(left, str) and left == right

    if _is_number(right):
        return _is_number(left) and bool(left == right)

    return False


def _compare_ordered(op: ScalarOp, left: Any, right: ScalarValue) -> bool:
    if _is_number(left) and _is_number(right):
        if op is ScalarOp.LT:
            return bool(left < right)
        if op is ScalarOp.LE:
            return bool(left <= right)
        if op is ScalarOp.GT:
            return bool(left > right)
        return bool(left >= right)

    if isinstance(left, str) and isinstance(right, str):
        if op is ScalarOp.LT:
            return left < right
        if op is ScalarOp.LE:
            return left <= right
        if op is ScalarOp.GT:
            return left > right
        return left >= right

    raise FilterEvaluationError(
        f"Cannot apply '{op.value}' to {type(left).__name__} and {type(right).__name__}"
    )


def _evaluate_contains(left: Any, right: ScalarValue) -> bool:
    if isinstance(left, str):
        if not isinstance(right, str):
            raise FilterEvaluationError(
                f"String 'contains' requires a str operand, got {type(right).__name__}"
            )
        return right in left

    if isinstance(left, (list, tuple)):
        return any(strict_equals(item, right) for item in left)

    raise FilterEvaluationError(
        f"Cannot apply 'contains' to value of type {type(left).__name__}"
    )


def _evaluate_comparison(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    value = resolve_field(record, expr.path)

    if value is _MISSING:
        return expr.op is ScalarOp.NE

    if expr.op is ScalarOp.EQ:
        return strict_equals(value, expr.value)

    if expr.op is ScalarOp.NE:
        return not strict_equals(value, expr.value)

    if expr.op is ScalarOp.CONTAINS:
        return _evaluate_contains(value, expr.value)

    return _compare_ordered(expr.op, value, expr.value)


def _evaluate_in(expr: InExpr, record: Mapping[str, Any]) -> bool:
    value = resolve_field(record, expr.path)
    if value is _MISSING:
        return False

    return any(strict_equals(value, item) for item in expr.values)


def evaluate_expr(expr: Expr, record: Mapping[str, Any]) -> bool:
    if isinstance(expr, ComparisonExpr):
        return _evaluate_comparison(expr, record)

    if isinstance(expr, InExpr):
        return _evaluate_in(expr, record)

    if isinstance(expr, NotExpr):
        return not evaluate_expr(expr.operand, record)

    if isinstance(expr, LogicalExpr):
        if expr.op is LogicalOp.AND:
            return evaluate_expr(expr.left, record) and evaluate_expr(expr.right, record)
        return evaluate_expr(expr.left, record) or evaluate_expr(expr.right, record)

    raise FilterEvaluationError(f"Unsupported expression node: {type(expr).__name__}")
