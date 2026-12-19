"""AST evaluator implementing strict filter DSL semantics."""

from __future__ import annotations

from collections.abc import Callable, Mapping
import operator as op_module
from typing import Any, Final, TypeGuard

from .ast_nodes import BinaryNode, ComparisonNode, ExprNode, FieldPath, NotNode, Scalar
from .errors import FilterEvaluationError

_MISSING: Final[object] = object()

_ORDERING_OPS: dict[str, Callable[[Any, Any], bool]] = {
    "<": op_module.lt,
    "<=": op_module.le,
    ">": op_module.gt,
    ">=": op_module.ge,
}


def _is_number(value: Any) -> TypeGuard[int | float]:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _strict_equals(left: Any, right: Any) -> bool:
    if isinstance(left, bool) or isinstance(right, bool):
        return isinstance(left, bool) and isinstance(right, bool) and left is right

    return bool(left == right)


def _resolve_field(record: Mapping[str, Any], path: FieldPath) -> Any:
    current: Any = record

    for segment in path:
        if not isinstance(current, Mapping) or segment not in current:
            return _MISSING

        current = current[segment]

    return current


def _evaluate_comparison(node: ComparisonNode, record: Mapping[str, Any]) -> bool:
    left = _resolve_field(record, node.path)
    operator = node.operator

    if operator == "==":
        if left is _MISSING:
            return False
        return _strict_equals(left, node.value)

    if operator == "!=":
        if left is _MISSING:
            return True
        return not _strict_equals(left, node.value)

    if left is _MISSING:
        return False

    if operator == "in":
        items = node.value
        assert isinstance(items, tuple)
        return any(_strict_equals(left, item) for item in items)

    if operator == "contains":
        return _evaluate_contains(left, node.value)

    ordering_fn = _ORDERING_OPS[operator]
    return _evaluate_ordering(ordering_fn, operator, left, node.value)


def _evaluate_ordering(
    ordering_fn: Callable[[Any, Any], bool],
    operator_name: str,
    left: Any,
    right: Scalar | tuple[Scalar, ...],
) -> bool:
    both_numbers = _is_number(left) and _is_number(right)
    both_strings = isinstance(left, str) and isinstance(right, str)

    if not (both_numbers or both_strings):
        raise FilterEvaluationError(
            f"Operator '{operator_name}' cannot compare "
            f"{type(left).__name__} and {type(right).__name__}"
        )

    return ordering_fn(left, right)


def _evaluate_contains(left: Any, right: Scalar | tuple[Scalar, ...]) -> bool:
    if isinstance(left, str):
        if not isinstance(right, str):
            raise FilterEvaluationError(
                f"Operator 'contains' on str requires a str operand, "
                f"got {type(right).__name__}"
            )
        return right in left

    if isinstance(left, (list, tuple)):
        return any(_strict_equals(element, right) for element in left)

    raise FilterEvaluationError(
        f"Operator 'contains' is not supported for {type(left).__name__}"
    )


def evaluate_node(node: ExprNode, record: Mapping[str, Any]) -> bool:
    """Evaluate a parsed filter AST against a single mapping record."""
    if isinstance(node, ComparisonNode):
        return _evaluate_comparison(node, record)

    if isinstance(node, NotNode):
        return not evaluate_node(node.operand, record)

    if node.operator == "AND":
        if not evaluate_node(node.left, record):
            return False
        return evaluate_node(node.right, record)

    if evaluate_node(node.left, record):
        return True
    return evaluate_node(node.right, record)
