"""Evaluation of filter ASTs against mapping records."""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, Final

from filter_dsl.ast_nodes import (
    BinaryExpr,
    ComparisonExpr,
    Expr,
    FieldRef,
    ListLiteral,
    Literal,
    UnaryExpr,
)
from filter_dsl.errors import EvalError
from filter_dsl.parser import parse

# Marks a field absent from the record, as opposed to present with value None.
_MISSING: Final = object()


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    """Return whether ``record`` satisfies ``expr``.

    The walk keeps its own stack, so expression depth is not bounded by the recursion limit.
    """
    pending_parents: list[UnaryExpr | BinaryExpr] = []
    current_expr = expr

    while True:
        comparison = _descend_to_first_comparison(current_expr, pending_parents)
        comparison_result = _evaluate_comparison(comparison, record)

        outcome = _unwind_parents(pending_parents, comparison_result)
        if isinstance(outcome, bool):
            return outcome

        current_expr = outcome


@dataclass(frozen=True)
class CompiledFilter:
    """A parsed filter that can be applied to many records."""

    source: str
    ast: Expr

    def matches(self, record: Mapping[str, Any]) -> bool:
        """Return whether ``record`` satisfies this filter."""
        return evaluate(self.ast, record)

    def filter_records(self, records: Iterable[Mapping[str, Any]]) -> list[Mapping[str, Any]]:
        """Return the matching records in their original order."""
        return [record for record in records if self.matches(record)]


def compile_filter(source: str) -> CompiledFilter:
    """Parse ``source`` once into a reusable filter."""
    return CompiledFilter(source=source, ast=parse(source))


def _descend_to_first_comparison(
    expr: Expr, pending_parents: list[UnaryExpr | BinaryExpr]
) -> ComparisonExpr:
    """Return the leftmost comparison in ``expr``, pushing every parent passed on the way."""
    current_expr = expr

    while not isinstance(current_expr, ComparisonExpr):
        pending_parents.append(current_expr)

        if isinstance(current_expr, UnaryExpr):
            current_expr = current_expr.operand
        else:
            current_expr = current_expr.left

    return current_expr


def _unwind_parents(
    pending_parents: list[UnaryExpr | BinaryExpr], child_result: bool
) -> bool | Expr:
    """Apply ``child_result`` to the pending parents, innermost first.

    Returns the final result, or the right operand that must be evaluated next.
    """
    result = child_result

    while pending_parents:
        parent = pending_parents.pop()

        if isinstance(parent, UnaryExpr):
            result = _apply_unary_operator(parent.operator, result)
        elif _needs_right_operand(parent.operator, result):
            return parent.right

    return result


def _apply_unary_operator(operator: str, operand_result: bool) -> bool:
    if operator != "NOT":
        raise EvalError(f"unknown unary operator {operator!r}")

    return not operand_result


def _needs_right_operand(operator: str, left_result: bool) -> bool:
    """Return whether the left result leaves the expression undecided."""
    if operator == "AND":
        return left_result

    if operator == "OR":
        return not left_result

    raise EvalError(f"unknown binary operator {operator!r}")


def _evaluate_comparison(comparison: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    operator = comparison.operator
    field_value = _resolve_field(comparison.field, record)

    if field_value is _MISSING:
        return operator == "!="

    if operator == "in":
        return _is_member(field_value, _require_list_literal(comparison))

    literal_value = _require_literal(comparison).value

    match operator:
        case "==":
            return _strictly_equals(field_value, literal_value)
        case "!=":
            return not _strictly_equals(field_value, literal_value)
        case "<" | "<=" | ">" | ">=":
            return _compare_order(operator, field_value, literal_value)
        case "contains":
            return _contains(field_value, literal_value)
        case _:
            raise EvalError(f"unknown comparison operator {operator!r}")


def _resolve_field(field: FieldRef, record: Mapping[str, Any]) -> Any:
    """Return the value at the field's path, or ``_MISSING`` if any step is absent."""
    current_value: Any = record

    for key in field.path:
        if not isinstance(current_value, Mapping) or key not in current_value:
            return _MISSING

        current_value = current_value[key]

    return current_value


def _require_literal(comparison: ComparisonExpr) -> Literal:
    if not isinstance(comparison.value, Literal):
        raise EvalError(f"operator {comparison.operator!r} requires a single literal")

    return comparison.value


def _require_list_literal(comparison: ComparisonExpr) -> ListLiteral:
    if not isinstance(comparison.value, ListLiteral):
        raise EvalError(f"operator {comparison.operator!r} requires a list literal")

    return comparison.value


def _strictly_equals(left: Any, right: Any) -> bool:
    """Compare with ``==``, except that a bool only ever equals another bool."""
    if isinstance(left, bool) != isinstance(right, bool):
        return False

    return bool(left == right)


def _is_member(field_value: Any, candidates: ListLiteral) -> bool:
    return any(_strictly_equals(field_value, candidate.value) for candidate in candidates.items)


def _contains(field_value: Any, literal_value: Any) -> bool:
    if isinstance(field_value, str):
        if not isinstance(literal_value, str):
            raise EvalError(
                f"cannot check whether a string contains {type(literal_value).__name__}"
            )

        return literal_value in field_value

    if isinstance(field_value, (list, tuple)):
        return any(_strictly_equals(element, literal_value) for element in field_value)

    raise EvalError(f"'contains' is not supported on {type(field_value).__name__}")


def _compare_order(operator: str, field_value: Any, literal_value: Any) -> bool:
    if not _are_orderable(field_value, literal_value):
        raise EvalError(
            f"cannot order {type(field_value).__name__} "
            f"and {type(literal_value).__name__} with {operator!r}"
        )

    match operator:
        case "<":
            return bool(field_value < literal_value)
        case "<=":
            return bool(field_value <= literal_value)
        case ">":
            return bool(field_value > literal_value)
        case ">=":
            return bool(field_value >= literal_value)
        case _:
            raise EvalError(f"unknown ordering operator {operator!r}")


def _are_orderable(left: Any, right: Any) -> bool:
    both_numbers = _is_number(left) and _is_number(right)
    both_strings = isinstance(left, str) and isinstance(right, str)

    return both_numbers or both_strings


def _is_number(candidate: Any) -> bool:
    return isinstance(candidate, (int, float)) and not isinstance(candidate, bool)
