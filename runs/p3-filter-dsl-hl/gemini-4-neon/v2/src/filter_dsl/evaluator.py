from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, Final, TypeVar

from filter_dsl.errors import FilterEvaluationError
from filter_dsl.parser import parse_filter_expression
from filter_dsl.types import (
    ComparisonNode,
    ComparisonOperator,
    FilterExpressionNode,
    FilterRecord,
    LogicalNode,
    LogicalOperator,
    NotNode,
    ScalarLiteral,
)

T_Record = TypeVar("T_Record", bound=Mapping[str, Any])

_MISSING_FIELD: Final[object] = object()


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    """Reusable, immutable compiled representation of a filter DSL expression."""

    expression: str
    _root_node: FilterExpressionNode

    def matches(self, record: FilterRecord) -> bool:
        """Evaluate this compiled filter against a single mapping record."""
        return _evaluate_expression_node(self._root_node, record)

    def filter_records(self, records: Iterable[T_Record]) -> list[T_Record]:
        """Filter an iterable of mapping records into a list of matching records."""
        matched_records: list[T_Record] = []
        for record in records:
            if self.matches(record):
                matched_records.append(record)
        return matched_records


def compile_filter(expression: str) -> CompiledFilter:
    """Parse and compile a filter DSL expression into an immutable CompiledFilter."""
    root_node = parse_filter_expression(expression)
    return CompiledFilter(expression=expression, _root_node=root_node)


def evaluate_filter(expression: str, record: FilterRecord) -> bool:
    """Parse and evaluate a filter DSL expression against a single mapping record."""
    root_node = parse_filter_expression(expression)
    return _evaluate_expression_node(root_node, record)


@dataclass(frozen=True, slots=True)
class _PendingLogicalFrame:
    operator: LogicalOperator
    right_node: FilterExpressionNode


_PENDING_NOT_FRAME: Final[object] = object()


def _evaluate_expression_node(
    root_node: FilterExpressionNode,
    record: FilterRecord,
) -> bool:
    if not isinstance(record, Mapping):
        raise FilterEvaluationError(
            f"Record must be a Mapping, got {type(record).__name__}"
        )

    pending_frames: list[object | _PendingLogicalFrame] = []
    current_node: FilterExpressionNode = root_node

    while True:
        # Descend through unary NOT and left branches of logical operators.
        while True:
            if isinstance(current_node, NotNode):
                pending_frames.append(_PENDING_NOT_FRAME)
                current_node = current_node.operand
            elif isinstance(current_node, LogicalNode):
                pending_frames.append(
                    _PendingLogicalFrame(current_node.operator, current_node.right)
                )
                current_node = current_node.left
            else:
                break

        current_result = _evaluate_comparison_node(current_node, record)

        # Unwind pending frames, applying NOT and short-circuiting AND/OR.
        should_descend_right = False
        while pending_frames:
            frame = pending_frames.pop()
            if frame is _PENDING_NOT_FRAME:
                current_result = not current_result
            elif isinstance(frame, _PendingLogicalFrame):
                if frame.operator is LogicalOperator.AND:
                    if not current_result:
                        continue
                    current_node = frame.right_node
                    should_descend_right = True
                    break
                else:
                    if current_result:
                        continue
                    current_node = frame.right_node
                    should_descend_right = True
                    break

        if not should_descend_right:
            return current_result


def _resolve_field_path(record: FilterRecord, field_path: tuple[str, ...]) -> Any:
    current_value: Any = record
    for segment in field_path:
        if not isinstance(current_value, Mapping):
            return _MISSING_FIELD
        if segment not in current_value:
            return _MISSING_FIELD
        current_value = current_value[segment]
    return current_value


def _evaluate_comparison_node(node: ComparisonNode, record: FilterRecord) -> bool:
    field_value = _resolve_field_path(record, node.field_path)
    operator = node.operator

    if field_value is _MISSING_FIELD:
        return operator is ComparisonOperator.NOT_EQUAL

    if operator is ComparisonOperator.EQUAL:
        assert not isinstance(node.literal, tuple)
        return _are_values_strictly_equal(field_value, node.literal)

    if operator is ComparisonOperator.NOT_EQUAL:
        assert not isinstance(node.literal, tuple)
        return not _are_values_strictly_equal(field_value, node.literal)

    if operator is ComparisonOperator.IN:
        assert isinstance(node.literal, tuple)
        return any(
            _are_values_strictly_equal(field_value, candidate)
            for candidate in node.literal
        )

    if operator is ComparisonOperator.CONTAINS:
        assert not isinstance(node.literal, tuple)
        return _evaluate_contains(field_value, node.literal)

    assert not isinstance(node.literal, tuple)
    return _evaluate_ordering(field_value, operator, node.literal)


def _are_values_strictly_equal(left_value: Any, right_literal: ScalarLiteral) -> bool:
    if right_literal is None:
        return left_value is None
    if isinstance(right_literal, bool):
        return isinstance(left_value, bool) and left_value is right_literal
    if isinstance(left_value, bool):
        return False
    if isinstance(right_literal, (int, float)):
        return isinstance(left_value, (int, float)) and left_value == right_literal
    if isinstance(right_literal, str):
        return isinstance(left_value, str) and left_value == right_literal
    return False


def _is_strict_number(candidate: Any) -> bool:
    return isinstance(candidate, (int, float)) and not isinstance(candidate, bool)


def _evaluate_ordering(
    field_value: Any,
    operator: ComparisonOperator,
    literal: ScalarLiteral,
) -> bool:
    is_numeric_pair = _is_strict_number(field_value) and _is_strict_number(literal)
    is_string_pair = isinstance(field_value, str) and isinstance(literal, str)

    if not (is_numeric_pair or is_string_pair):
        raise FilterEvaluationError(
            f"Cannot compare {type(field_value).__name__} and "
            f"{type(literal).__name__} with '{operator.value}'"
        )

    if operator is ComparisonOperator.LESS_THAN:
        return bool(field_value < literal)
    if operator is ComparisonOperator.LESS_EQUAL:
        return bool(field_value <= literal)
    if operator is ComparisonOperator.GREATER_THAN:
        return bool(field_value > literal)
    return bool(field_value >= literal)


def _evaluate_contains(field_value: Any, literal: ScalarLiteral) -> bool:
    if isinstance(field_value, str):
        if not isinstance(literal, str):
            raise FilterEvaluationError(
                "Operator 'contains' on str requires a str operand, "
                f"got {type(literal).__name__}"
            )
        return literal in field_value

    if isinstance(field_value, (list, tuple)):
        return any(
            _are_values_strictly_equal(element, literal) for element in field_value
        )

    raise FilterEvaluationError(
        f"Operator 'contains' is not supported for {type(field_value).__name__}"
    )
