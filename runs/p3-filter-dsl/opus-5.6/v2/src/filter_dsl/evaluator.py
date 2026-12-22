"""Evaluation of filter expressions against mapping records."""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any

from .ast_nodes import (
    BinaryExpr,
    ComparisonExpr,
    Expr,
    FieldRef,
    ListLiteral,
    UnaryExpr,
)
from .errors import EvalError
from .parser import parse


class _Missing:
    """Type of the sentinel for a field that is absent from the record."""


_MISSING = _Missing()


@dataclass(frozen=True)
class CompiledFilter:
    source: str
    ast: Expr

    def matches(self, record: Mapping[str, Any]) -> bool:
        """Return whether the record satisfies this filter."""
        return evaluate(self.ast, record)

    def filter_records(self, records: Iterable[Mapping[str, Any]]) -> list[Mapping[str, Any]]:
        """Return the records that satisfy this filter, in their original order."""
        return [record for record in records if self.matches(record)]


def compile_filter(source: str) -> CompiledFilter:
    """Parse source once so that it can be applied to many records."""
    return CompiledFilter(source, parse(source))


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    """Return whether the record satisfies the expression.

    Operators waiting for an operand are kept in a list instead of on the call stack,
    so long AND/OR chains cannot exceed Python's recursion limit.
    """
    waiting_operators: list[UnaryExpr | BinaryExpr] = []
    current_expr = expr

    while True:
        # Descend to the leftmost comparison.
        while not isinstance(current_expr, ComparisonExpr):
            waiting_operators.append(current_expr)
            if isinstance(current_expr, UnaryExpr):
                current_expr = current_expr.operand
            else:
                current_expr = current_expr.left

        result = _evaluate_comparison(current_expr, record)

        # Apply waiting operators until one needs its right operand.
        while waiting_operators:
            waiting_operator = waiting_operators.pop()

            if isinstance(waiting_operator, UnaryExpr):
                result = not result
                continue

            short_circuit_result = waiting_operator.operator == "OR"
            if result != short_circuit_result:
                # The right operand's result is the result of the whole AND/OR.
                current_expr = waiting_operator.right
                break
        else:
            return result


def _evaluate_comparison(comparison: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    field_value = _resolve_field(comparison.field, record)
    if field_value is _MISSING:
        return comparison.operator == "!="

    if isinstance(comparison.value, ListLiteral):
        return any(_strictly_equal(field_value, item.value) for item in comparison.value.items)

    literal_value = comparison.value.value
    match comparison.operator:
        case "==":
            return _strictly_equal(field_value, literal_value)
        case "!=":
            return not _strictly_equal(field_value, literal_value)
        case "contains":
            return _contains(field_value, literal_value)
        case _:
            return _compare_order(field_value, comparison.operator, literal_value)


def _resolve_field(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current: Any = record
    for key in field.path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]
    return current


def _strictly_equal(left: Any, right: Any) -> bool:
    """Compare values without treating bool as a number."""
    if isinstance(left, bool) != isinstance(right, bool):
        return False
    return bool(left == right)


def _contains(field_value: Any, literal_value: Any) -> bool:
    if isinstance(field_value, str):
        if not isinstance(literal_value, str):
            raise EvalError(
                f"'contains' on a string requires a string, got {type(literal_value).__name__}"
            )
        return literal_value in field_value

    if isinstance(field_value, (list, tuple)):
        return any(_strictly_equal(element, literal_value) for element in field_value)

    raise EvalError(f"'contains' is not supported on {type(field_value).__name__}")


def _compare_order(field_value: Any, operator: str, literal_value: Any) -> bool:
    both_numeric = _is_number(field_value) and _is_number(literal_value)
    both_strings = isinstance(field_value, str) and isinstance(literal_value, str)
    if not both_numeric and not both_strings:
        raise EvalError(
            f"Cannot apply {operator!r} to {type(field_value).__name__} "
            f"and {type(literal_value).__name__}"
        )

    match operator:
        case "<":
            return field_value < literal_value
        case "<=":
            return field_value <= literal_value
        case ">":
            return field_value > literal_value
        case ">=":
            return field_value >= literal_value
        case _:
            raise EvalError(f"Unknown comparison operator {operator!r}")


def _is_number(candidate: Any) -> bool:
    return isinstance(candidate, (int, float)) and not isinstance(candidate, bool)
