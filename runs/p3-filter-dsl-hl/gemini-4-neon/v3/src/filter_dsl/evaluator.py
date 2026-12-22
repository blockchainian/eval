"""Iterative AST evaluator with strict type semantics and short-circuit logic."""

from __future__ import annotations

from collections.abc import Mapping
from enum import Enum
from typing import Any

from .ast_nodes import (
    FieldPath,
    FilterExpr,
    InComparisonExpr,
    LogicalExpr,
    LogicalOperator,
    NotExpr,
    ScalarComparisonExpr,
    ScalarComparisonOperator,
    ScalarLiteral,
)
from .errors import FilterEvaluationError

_MISSING = object()


class _FrameKind(Enum):
    NOT = "NOT"
    AND = "AND"
    OR = "OR"


def _is_number(candidate: Any) -> bool:
    return isinstance(candidate, (int, float)) and not isinstance(candidate, bool)


def _is_strictly_equal(left: Any, right: ScalarLiteral) -> bool:
    if isinstance(right, bool):
        return isinstance(left, bool) and left is right

    if right is None:
        return left is None

    if _is_number(right):
        return _is_number(left) and bool(left == right)

    if isinstance(right, str):
        return isinstance(left, str) and left == right

    return False


def _resolve_field_path(record: Mapping[str, Any], path: FieldPath) -> Any:
    current: Any = record
    for segment in path.segments:
        if not isinstance(current, Mapping):
            return _MISSING
        if segment not in current:
            return _MISSING
        try:
            current = current[segment]
        except KeyError:
            return _MISSING
    return current


def _evaluate_ordering(
    left: Any,
    operator: ScalarComparisonOperator,
    right: ScalarLiteral,
) -> bool:
    both_numbers = _is_number(left) and _is_number(right)
    both_strings = isinstance(left, str) and isinstance(right, str)

    if not (both_numbers or both_strings):
        raise FilterEvaluationError(
            f"Operator '{operator.value}' requires both operands to be numeric or both str, "
            f"got {type(left).__name__} and {type(right).__name__}"
        )

    if operator is ScalarComparisonOperator.LT:
        return bool(left < right)
    if operator is ScalarComparisonOperator.LE:
        return bool(left <= right)
    if operator is ScalarComparisonOperator.GT:
        return bool(left > right)
    return bool(left >= right)


def _evaluate_contains(left: Any, right: ScalarLiteral) -> bool:
    if isinstance(left, str):
        if not isinstance(right, str):
            raise FilterEvaluationError(
                f"Operator 'contains' on str requires a str literal, got {type(right).__name__}"
            )
        return right in left

    if isinstance(left, (list, tuple)):
        return any(_is_strictly_equal(element, right) for element in left)

    raise FilterEvaluationError(
        f"Operator 'contains' requires str, list, or tuple field value, got {type(left).__name__}"
    )


def _evaluate_scalar_comparison(
    expr: ScalarComparisonExpr,
    record: Mapping[str, Any],
) -> bool:
    field_value = _resolve_field_path(record, expr.field)
    operator = expr.operator

    if field_value is _MISSING:
        return operator is ScalarComparisonOperator.NE

    if operator is ScalarComparisonOperator.EQ:
        return _is_strictly_equal(field_value, expr.right)

    if operator is ScalarComparisonOperator.NE:
        return not _is_strictly_equal(field_value, expr.right)

    if operator is ScalarComparisonOperator.CONTAINS:
        return _evaluate_contains(field_value, expr.right)

    return _evaluate_ordering(field_value, operator, expr.right)


def _evaluate_in_comparison(
    expr: InComparisonExpr,
    record: Mapping[str, Any],
) -> bool:
    field_value = _resolve_field_path(record, expr.field)
    if field_value is _MISSING:
        return False
    return any(_is_strictly_equal(field_value, candidate) for candidate in expr.candidates)


def evaluate_ast(root: FilterExpr, record: Mapping[str, Any]) -> bool:
    """Evaluate a parsed filter AST against a mapping record iteratively."""
    if not isinstance(record, Mapping):
        raise TypeError(f"Record must be a Mapping, got {type(record).__name__}")

    continuations: list[tuple[_FrameKind, FilterExpr | None]] = []
    current: FilterExpr = root

    while True:
        if isinstance(current, NotExpr):
            continuations.append((_FrameKind.NOT, None))
            current = current.operand
            continue

        if isinstance(current, LogicalExpr):
            frame_kind = (
                _FrameKind.AND if current.operator is LogicalOperator.AND else _FrameKind.OR
            )
            continuations.append((frame_kind, current.right))
            current = current.left
            continue

        if isinstance(current, InComparisonExpr):
            result = _evaluate_in_comparison(current, record)
        else:
            result = _evaluate_scalar_comparison(current, record)

        while continuations:
            frame_kind, right_expr = continuations.pop()
            if frame_kind is _FrameKind.NOT:
                result = not result
                continue

            if frame_kind is _FrameKind.AND:
                if not result:
                    continue
                if right_expr is not None:
                    current = right_expr
                    break
                continue

            if result:
                continue
            if right_expr is not None:
                current = right_expr
                break
        else:
            return result
