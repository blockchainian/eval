"""Strict-typed, short-circuiting AST evaluator for the query filter DSL."""

from __future__ import annotations

from collections.abc import Iterable, Mapping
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


_MISSING = object()


def _resolve_field(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current: Any = record
    for segment in field.path:
        if isinstance(current, Mapping) and segment in current:
            current = current[segment]
        else:
            return _MISSING
    return current


def _is_strictly_equal(left: Any, right: Any) -> bool:
    if isinstance(left, bool) or isinstance(right, bool):
        return isinstance(left, bool) and isinstance(right, bool) and left == right
    return bool(left == right)


def _is_numeric(candidate: Any) -> bool:
    return isinstance(candidate, (int, float)) and not isinstance(candidate, bool)


def _evaluate_ordering(operator: str, field_value: Any, rhs_value: Any) -> bool:
    if _is_numeric(field_value) and _is_numeric(rhs_value):
        if operator == "<":
            return bool(field_value < rhs_value)
        if operator == "<=":
            return bool(field_value <= rhs_value)
        if operator == ">":
            return bool(field_value > rhs_value)
        if operator == ">=":
            return bool(field_value >= rhs_value)

    if isinstance(field_value, str) and isinstance(rhs_value, str):
        if operator == "<":
            return field_value < rhs_value
        if operator == "<=":
            return field_value <= rhs_value
        if operator == ">":
            return field_value > rhs_value
        if operator == ">=":
            return field_value >= rhs_value

    raise EvalError(
        f"Cannot apply operator '{operator}' to values of types "
        f"{type(field_value).__name__} and {type(rhs_value).__name__}"
    )


def _evaluate_contains(field_value: Any, rhs_value: Any) -> bool:
    if isinstance(field_value, str):
        if not isinstance(rhs_value, str):
            raise EvalError(
                f"String 'contains' requires a string operand, got {type(rhs_value).__name__}"
            )
        return rhs_value in field_value

    if isinstance(field_value, (list, tuple)):
        return any(_is_strictly_equal(element, rhs_value) for element in field_value)

    raise EvalError(
        f"Operator 'contains' is not supported for field type {type(field_value).__name__}"
    )


def _evaluate_comparison(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    field_value = _resolve_field(expr.field, record)
    operator = expr.operator

    if field_value is _MISSING:
        return operator == "!="

    if operator == "in":
        if not isinstance(expr.value, ListLiteral):
            raise EvalError("Operator 'in' requires a ListLiteral operand")
        return any(_is_strictly_equal(field_value, literal.value) for literal in expr.value.items)

    if not isinstance(expr.value, Literal):
        raise EvalError(f"Operator '{operator}' requires a Literal operand")
    rhs_value = expr.value.value

    if operator == "==":
        return _is_strictly_equal(field_value, rhs_value)

    if operator == "!=":
        return not _is_strictly_equal(field_value, rhs_value)

    if operator in ("<", "<=", ">", ">="):
        return _evaluate_ordering(operator, field_value, rhs_value)

    if operator == "contains":
        return _evaluate_contains(field_value, rhs_value)

    raise EvalError(f"Unsupported comparison operator: {operator!r}")


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    """Evaluate a parsed filter expression against a single mapping record."""
    current_expr: Expr | None = expr
    continuations: list[tuple[str, Expr | None]] = []
    result = False

    while True:
        # Descend to the next comparison node while recording pending boolean continuations
        while current_expr is not None:
            if isinstance(current_expr, ComparisonExpr):
                result = _evaluate_comparison(current_expr, record)
                current_expr = None
            elif isinstance(current_expr, UnaryExpr):
                if current_expr.operator != "NOT":
                    raise EvalError(f"Unsupported unary operator: {current_expr.operator!r}")
                continuations.append(("NOT", None))
                current_expr = current_expr.operand
            elif isinstance(current_expr, BinaryExpr):
                if current_expr.operator not in ("AND", "OR"):
                    raise EvalError(f"Unsupported binary operator: {current_expr.operator!r}")
                continuations.append((current_expr.operator, current_expr.right))
                current_expr = current_expr.left
            else:
                raise EvalError(f"Unsupported expression node: {type(current_expr).__name__}")

        # Unwind continuations with short-circuiting for AND / OR
        while continuations:
            operator, right_expr = continuations.pop()
            if operator == "NOT":
                result = not result
            elif operator == "AND":
                if result:
                    current_expr = right_expr
                    break
            elif operator == "OR":
                if not result:
                    current_expr = right_expr
                    break

        if current_expr is None:
            return result


@dataclass(frozen=True)
class CompiledFilter:
    """Pre-parsed filter expression ready for repeated record evaluation."""

    source: str
    ast: Expr

    def matches(self, record: Mapping[str, Any]) -> bool:
        """Return True if the record satisfies this filter."""
        return evaluate(self.ast, record)

    def filter_records(self, records: Iterable[Mapping[str, Any]]) -> list[Mapping[str, Any]]:
        """Return all records from the iterable that satisfy this filter."""
        return [record for record in records if evaluate(self.ast, record)]


def compile_filter(source: str) -> CompiledFilter:
    """Compile a filter DSL source string into a reusable CompiledFilter."""
    return CompiledFilter(source=source, ast=parse(source))
