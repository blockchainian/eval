"""Evaluation of filter ASTs against mapping records."""

import operator
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass
from typing import Any

from .ast_nodes import BinaryExpr, ComparisonExpr, Expr, FieldRef, UnaryExpr
from .errors import EvalError
from .parser import parse

_MISSING = object()

_ORDERING_OPERATORS: dict[str, Callable[[Any, Any], bool]] = {
    "<": operator.lt,
    "<=": operator.le,
    ">": operator.gt,
    ">=": operator.ge,
}


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    """Return whether the record satisfies the filter expression."""
    # An explicit stack keeps long AND/OR/NOT chains off the Python call stack.
    pending_nodes: list[UnaryExpr | BinaryExpr] = []
    current_expr = expr
    while True:
        # Descend to the leftmost comparison.
        while not isinstance(current_expr, ComparisonExpr):
            pending_nodes.append(current_expr)
            if isinstance(current_expr, UnaryExpr):
                current_expr = current_expr.operand
            else:
                current_expr = current_expr.left
        is_match = _evaluate_comparison(current_expr, record)

        # Climb back up until some right operand still has to be evaluated.
        while pending_nodes:
            node = pending_nodes.pop()
            if isinstance(node, UnaryExpr):
                is_match = not is_match
            elif is_match == (node.operator == "AND"):
                # Not short-circuited: the right operand decides the result.
                current_expr = node.right
                break
        else:
            return is_match


@dataclass(frozen=True)
class CompiledFilter:
    """A parsed filter that can be applied to many records."""

    source: str
    ast: Expr

    def matches(self, record: Mapping[str, Any]) -> bool:
        return evaluate(self.ast, record)

    def filter_records(
        self, records: Iterable[Mapping[str, Any]]
    ) -> list[Mapping[str, Any]]:
        return [record for record in records if self.matches(record)]


def compile_filter(source: str) -> CompiledFilter:
    """Parse the source once into a reusable filter."""
    return CompiledFilter(source=source, ast=parse(source))


def _evaluate_comparison(
    comparison: ComparisonExpr, record: Mapping[str, Any]
) -> bool:
    field_value = _resolve_field(comparison.field, record)
    if field_value is _MISSING:
        return comparison.operator == "!="

    match comparison.operator:
        case "==":
            return _is_strictly_equal(field_value, comparison.value.value)
        case "!=":
            return not _is_strictly_equal(field_value, comparison.value.value)
        case "in":
            return any(
                _is_strictly_equal(field_value, literal.value)
                for literal in comparison.value.items
            )
        case "contains":
            return _contains_value(field_value, comparison.value.value)
        case _:
            return _compare_order(
                field_value, comparison.operator, comparison.value.value
            )


def _resolve_field(field_ref: FieldRef, record: Mapping[str, Any]) -> Any:
    current_value: Any = record
    for key in field_ref.path:
        if not isinstance(current_value, Mapping) or key not in current_value:
            return _MISSING
        current_value = current_value[key]
    return current_value


def _is_strictly_equal(left_value: Any, right_value: Any) -> bool:
    if isinstance(left_value, bool) != isinstance(right_value, bool):
        return False
    return bool(left_value == right_value)


def _contains_value(field_value: Any, needle: Any) -> bool:
    if isinstance(field_value, str):
        if not isinstance(needle, str):
            raise EvalError(
                f"'contains' on a string needs a string, got {type(needle).__name__}"
            )
        return needle in field_value
    if isinstance(field_value, (list, tuple)):
        return any(_is_strictly_equal(element, needle) for element in field_value)
    raise EvalError(f"'contains' is not supported on {type(field_value).__name__}")


def _compare_order(field_value: Any, operator_symbol: str, bound: Any) -> bool:
    are_numbers = _is_number(field_value) and _is_number(bound)
    are_strings = isinstance(field_value, str) and isinstance(bound, str)
    if not (are_numbers or are_strings):
        raise EvalError(
            f"'{operator_symbol}' cannot order "
            f"{type(field_value).__name__} and {type(bound).__name__}"
        )
    return _ORDERING_OPERATORS[operator_symbol](field_value, bound)


def _is_number(candidate: Any) -> bool:
    return isinstance(candidate, (int, float)) and not isinstance(candidate, bool)
