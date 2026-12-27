"""Evaluate filter expressions against mapping records."""

from __future__ import annotations

import operator
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass
from typing import Any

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


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    """Return whether the record satisfies the expression.

    The tree is walked with an explicit stack, so its depth is not limited by
    the interpreter's recursion limit.
    """
    pending_exprs: list[UnaryExpr | BinaryExpr] = []
    current_expr = expr

    while True:
        # Descend to the leftmost comparison, remembering each boolean parent.
        while not isinstance(current_expr, ComparisonExpr):
            pending_exprs.append(current_expr)
            if isinstance(current_expr, UnaryExpr):
                current_expr = current_expr.operand
            else:
                current_expr = current_expr.left

        is_match = _evaluate_comparison(current_expr, record)

        # Unwind until some parent still needs its right operand. That operand's
        # result is the parent's result, so the parent is not pushed back.
        while pending_exprs:
            parent_expr = pending_exprs.pop()
            if isinstance(parent_expr, UnaryExpr):
                is_match = not is_match
            elif is_match == (parent_expr.operator == "AND"):
                current_expr = parent_expr.right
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


_MISSING_FIELD = object()

_ORDERING_BY_SYMBOL: dict[str, Callable[[Any, Any], bool]] = {
    "<": operator.lt,
    "<=": operator.le,
    ">": operator.gt,
    ">=": operator.ge,
}


def _evaluate_comparison(
    comparison: ComparisonExpr, record: Mapping[str, Any]
) -> bool:
    field_value = _resolve_field(comparison.field, record)
    if field_value is _MISSING_FIELD:
        return comparison.operator == "!="

    rhs = comparison.value
    if comparison.operator == "in" and isinstance(rhs, ListLiteral):
        return any(_is_strictly_equal(field_value, item.value) for item in rhs.items)

    if isinstance(rhs, Literal):
        if comparison.operator == "==":
            return _is_strictly_equal(field_value, rhs.value)
        if comparison.operator == "!=":
            return not _is_strictly_equal(field_value, rhs.value)
        if comparison.operator == "contains":
            return _contains_literal(field_value, rhs.value)
        if comparison.operator in _ORDERING_BY_SYMBOL:
            return _compare_order(field_value, comparison.operator, rhs.value)

    raise EvalError(
        f"unsupported operator {comparison.operator!r} for {type(rhs).__name__}"
    )


def _resolve_field(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current_value: Any = record
    for key in field.path:
        if not isinstance(current_value, Mapping) or key not in current_value:
            return _MISSING_FIELD
        current_value = current_value[key]

    return current_value


def _is_strictly_equal(field_value: Any, literal_value: Any) -> bool:
    if isinstance(field_value, bool) != isinstance(literal_value, bool):
        return False
    return bool(field_value == literal_value)


def _compare_order(field_value: Any, symbol: str, literal_value: Any) -> bool:
    are_both_strings = isinstance(field_value, str) and isinstance(literal_value, str)
    are_both_numbers = all(
        isinstance(operand, (int, float)) and not isinstance(operand, bool)
        for operand in (field_value, literal_value)
    )
    if not (are_both_strings or are_both_numbers):
        raise EvalError(
            f"cannot apply {symbol!r} to {type(field_value).__name__} "
            f"and {type(literal_value).__name__}"
        )

    return _ORDERING_BY_SYMBOL[symbol](field_value, literal_value)


def _contains_literal(field_value: Any, literal_value: Any) -> bool:
    if isinstance(field_value, str):
        if not isinstance(literal_value, str):
            raise EvalError(
                f"cannot search a string for {type(literal_value).__name__}"
            )
        return literal_value in field_value

    if isinstance(field_value, (list, tuple)):
        return any(_is_strictly_equal(element, literal_value) for element in field_value)

    raise EvalError(f"'contains' is not supported on {type(field_value).__name__}")
