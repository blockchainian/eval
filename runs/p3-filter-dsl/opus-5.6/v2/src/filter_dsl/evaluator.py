"""Evaluation of filter ASTs against mapping records."""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any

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

# Marks a field path that does not exist in the record, as opposed to a null field.
_MISSING = object()


@dataclass(frozen=True)
class CompiledFilter:
    """A parsed filter that can be applied to any number of records."""

    source: str
    ast: Expr

    def matches(self, record: Mapping[str, Any]) -> bool:
        return evaluate(self.ast, record)

    def filter_records(
        self, records: Iterable[Mapping[str, Any]]
    ) -> list[Mapping[str, Any]]:
        return [record for record in records if self.matches(record)]


def compile_filter(source: str) -> CompiledFilter:
    """Parse the filter source once so it can be reused across records."""
    return CompiledFilter(source=source, ast=parse(source))


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    """Return whether the record satisfies the filter expression.

    Pending parents are kept on an explicit stack instead of the call stack, so
    the depth of the expression is not bounded by Python's recursion limit.
    """
    pending_parents: list[UnaryExpr | BinaryExpr] = []
    next_expr: Expr | None = expr
    result = False

    while next_expr is not None:
        # Descend to the leftmost comparison.
        while not isinstance(next_expr, ComparisonExpr):
            pending_parents.append(next_expr)
            if isinstance(next_expr, UnaryExpr):
                next_expr = next_expr.operand
            else:
                next_expr = next_expr.left

        result = _evaluate_comparison(next_expr, record)
        next_expr = None

        # Unwind until a parent needs its right operand evaluated.
        while pending_parents and next_expr is None:
            parent = pending_parents.pop()

            if isinstance(parent, UnaryExpr):
                result = not result
                continue

            is_short_circuited = result if parent.operator == "OR" else not result
            if not is_short_circuited:
                # The right operand's result becomes the parent's result.
                next_expr = parent.right

    return result


def _evaluate_comparison(
    comparison: ComparisonExpr, record: Mapping[str, Any]
) -> bool:
    field_value = _resolve_field(comparison.field, record)
    if field_value is _MISSING:
        return comparison.operator == "!="

    if isinstance(comparison.value, ListLiteral):
        return any(
            _are_strictly_equal(field_value, literal.value)
            for literal in comparison.value.items
        )

    if comparison.operator == "==":
        return _are_strictly_equal(field_value, comparison.value.value)
    if comparison.operator == "!=":
        return not _are_strictly_equal(field_value, comparison.value.value)
    if comparison.operator == "contains":
        return _contains_literal(comparison.field, field_value, comparison.value)

    return _compare_order(comparison, field_value, comparison.value.value)


def _resolve_field(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current: Any = record

    for key in field.path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]

    return current


def _are_strictly_equal(left_value: Any, right_value: Any) -> bool:
    """Compare values without treating bool as a number."""
    if isinstance(left_value, bool) != isinstance(right_value, bool):
        return False

    return bool(left_value == right_value)


def _contains_literal(field: FieldRef, field_value: Any, literal: Literal) -> bool:
    if isinstance(field_value, str):
        if not isinstance(literal.value, str):
            raise EvalError(
                f"Operator 'contains' on string field '{'.'.join(field.path)}' "
                f"requires a string, got {type(literal.value).__name__}"
            )
        return literal.value in field_value

    if isinstance(field_value, (list, tuple)):
        return any(
            _are_strictly_equal(element, literal.value) for element in field_value
        )

    raise EvalError(
        f"Operator 'contains' requires field '{'.'.join(field.path)}' to be a "
        f"string, list, or tuple, got {type(field_value).__name__}"
    )


def _compare_order(
    comparison: ComparisonExpr, field_value: Any, literal_value: Any
) -> bool:
    are_both_numbers = _is_number(field_value) and _is_number(literal_value)
    are_both_strings = isinstance(field_value, str) and isinstance(literal_value, str)
    if not are_both_numbers and not are_both_strings:
        raise EvalError(
            f"Operator '{comparison.operator}' cannot order field "
            f"'{'.'.join(comparison.field.path)}' of type "
            f"{type(field_value).__name__} against {type(literal_value).__name__}"
        )

    match comparison.operator:
        case "<":
            return field_value < literal_value
        case "<=":
            return field_value <= literal_value
        case ">":
            return field_value > literal_value
        case ">=":
            return field_value >= literal_value
        case _:
            raise EvalError(f"Unknown comparison operator '{comparison.operator}'")


def _is_number(candidate_value: Any) -> bool:
    return isinstance(candidate_value, (int, float)) and not isinstance(
        candidate_value, bool
    )
