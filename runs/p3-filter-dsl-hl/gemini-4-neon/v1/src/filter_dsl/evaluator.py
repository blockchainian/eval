"""Iterative evaluator for query filter ASTs with strict type semantics."""

from __future__ import annotations

from collections.abc import Mapping
from enum import Enum
from typing import Any

from filter_dsl.ast import (
    AndNode,
    FilterExpr,
    MembershipNode,
    NotNode,
    OrNode,
    ScalarComparisonNode,
    ScalarComparisonOperator,
    ScalarValue,
)
from filter_dsl.errors import FilterEvaluationError

_MISSING: object = object()


class _EvalFrameKind(Enum):
    NOT = "NOT"
    AND_RIGHT = "AND_RIGHT"
    OR_RIGHT = "OR_RIGHT"


def _is_number(value: object) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _strict_equals(left: object, right: object) -> bool:
    if isinstance(left, bool) or isinstance(right, bool):
        return isinstance(left, bool) and isinstance(right, bool) and left is right
    return bool(left == right)


def _resolve_field_path(record: Mapping[str, Any], field_path: tuple[str, ...]) -> object:
    current: object = record
    for segment in field_path:
        if not isinstance(current, Mapping) or segment not in current:
            return _MISSING
        current = current[segment]
    return current


def _evaluate_ordering(
    left: object,
    right: ScalarValue,
    operator: ScalarComparisonOperator,
) -> bool:
    both_numbers = _is_number(left) and _is_number(right)
    both_strings = isinstance(left, str) and isinstance(right, str)
    if not (both_numbers or both_strings):
        raise FilterEvaluationError(
            f"Cannot apply '{operator.value}' to {type(left).__name__} and {type(right).__name__}"
        )

    if operator is ScalarComparisonOperator.LT:
        return bool(left < right)  # type: ignore[operator]
    if operator is ScalarComparisonOperator.LE:
        return bool(left <= right)  # type: ignore[operator]
    if operator is ScalarComparisonOperator.GT:
        return bool(left > right)  # type: ignore[operator]
    return bool(left >= right)  # type: ignore[operator]


def _evaluate_contains(field_value: object, literal: ScalarValue) -> bool:
    if isinstance(field_value, str):
        if not isinstance(literal, str):
            raise FilterEvaluationError(
                f"String 'contains' requires a string operand, got {type(literal).__name__}"
            )
        return literal in field_value

    if isinstance(field_value, (list, tuple)):
        return any(_strict_equals(element, literal) for element in field_value)

    raise FilterEvaluationError(
        f"Cannot apply 'contains' to value of type {type(field_value).__name__}"
    )


def _evaluate_scalar_comparison(
    node: ScalarComparisonNode,
    record: Mapping[str, Any],
) -> bool:
    field_value = _resolve_field_path(record, node.field_path)

    if node.operator is ScalarComparisonOperator.EQ:
        if field_value is _MISSING:
            return False
        return _strict_equals(field_value, node.literal)

    if node.operator is ScalarComparisonOperator.NE:
        if field_value is _MISSING:
            return True
        return not _strict_equals(field_value, node.literal)

    if field_value is _MISSING:
        return False

    if node.operator is ScalarComparisonOperator.CONTAINS:
        return _evaluate_contains(field_value, node.literal)

    return _evaluate_ordering(field_value, node.literal, node.operator)


def _evaluate_membership(
    node: MembershipNode,
    record: Mapping[str, Any],
) -> bool:
    field_value = _resolve_field_path(record, node.field_path)
    if field_value is _MISSING:
        return False
    return any(_strict_equals(field_value, candidate) for candidate in node.literals)


def evaluate_expression(expr: FilterExpr, record: Mapping[str, Any]) -> bool:
    """Evaluate a parsed filter AST against a mapping record without recursion."""
    frames: list[tuple[_EvalFrameKind, FilterExpr | None]] = []
    current: FilterExpr | None = expr
    result = False

    while True:
        while current is not None:
            if isinstance(current, ScalarComparisonNode):
                result = _evaluate_scalar_comparison(current, record)
                current = None
            elif isinstance(current, MembershipNode):
                result = _evaluate_membership(current, record)
                current = None
            elif isinstance(current, NotNode):
                frames.append((_EvalFrameKind.NOT, None))
                current = current.operand
            elif isinstance(current, AndNode):
                frames.append((_EvalFrameKind.AND_RIGHT, current.right))
                current = current.left
            elif isinstance(current, OrNode):
                frames.append((_EvalFrameKind.OR_RIGHT, current.right))
                current = current.left

        while frames:
            frame_kind, right_expr = frames.pop()
            if frame_kind is _EvalFrameKind.NOT:
                result = not result
            elif frame_kind is _EvalFrameKind.AND_RIGHT:
                if result:
                    current = right_expr
                    break
            elif frame_kind is _EvalFrameKind.OR_RIGHT:
                if not result:
                    current = right_expr
                    break
        else:
            return result
