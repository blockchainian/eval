from __future__ import annotations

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

_MISSING: Final[object] = object()
_ORDERING_OPERATORS: Final[frozenset[str]] = frozenset({"<", "<=", ">", ">="})


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    """Evaluate a filter AST against a record using an explicit stack."""
    continuations: list[tuple[str, Expr | None]] = []
    current_expr: Expr | None = expr
    current_result = False

    while True:
        while current_expr is not None:
            if isinstance(current_expr, ComparisonExpr):
                current_result = _evaluate_comparison(current_expr, record)
                current_expr = None
            elif isinstance(current_expr, UnaryExpr):
                if current_expr.operator != "NOT":
                    raise EvalError(f"Unsupported unary operator: {current_expr.operator!r}")
                continuations.append(("NOT", None))
                current_expr = current_expr.operand
            elif isinstance(current_expr, BinaryExpr):
                if current_expr.operator == "AND":
                    continuations.append(("AND", current_expr.right))
                elif current_expr.operator == "OR":
                    continuations.append(("OR", current_expr.right))
                else:
                    raise EvalError(f"Unsupported binary operator: {current_expr.operator!r}")
                current_expr = current_expr.left
            else:
                raise EvalError(f"Unsupported expression node: {type(current_expr).__name__}")

        while continuations:
            pending_op, right_expr = continuations.pop()
            if pending_op == "NOT":
                current_result = not current_result
            elif pending_op == "AND":
                if current_result:
                    current_expr = right_expr
                    break
            elif pending_op == "OR":
                if not current_result:
                    current_expr = right_expr
                    break

        if current_expr is None:
            return current_result


@dataclass(frozen=True)
class CompiledFilter:
    source: str
    ast: Expr

    def matches(self, record: Mapping[str, Any]) -> bool:
        return evaluate(self.ast, record)

    def filter_records(
        self,
        records: Iterable[Mapping[str, Any]],
    ) -> list[Mapping[str, Any]]:
        return [record for record in records if evaluate(self.ast, record)]


def compile_filter(source: str) -> CompiledFilter:
    """Parse a filter expression string into a reusable CompiledFilter."""
    return CompiledFilter(source=source, ast=parse(source))


def _resolve_field_value(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current_value: Any = record
    for segment in field.path:
        if isinstance(current_value, Mapping) and segment in current_value:
            current_value = current_value[segment]
        else:
            return _MISSING
    return current_value


def _evaluate_comparison(comparison: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    operator = comparison.operator
    field_value = _resolve_field_value(comparison.field, record)

    if operator == "==":
        rhs_literal = _require_scalar_literal(comparison)
        if field_value is _MISSING:
            return False
        return _is_strictly_equal(field_value, rhs_literal.value)

    if operator == "!=":
        rhs_literal = _require_scalar_literal(comparison)
        if field_value is _MISSING:
            return True
        return not _is_strictly_equal(field_value, rhs_literal.value)

    if operator in _ORDERING_OPERATORS:
        rhs_literal = _require_scalar_literal(comparison)
        if field_value is _MISSING:
            return False
        return _evaluate_ordering(operator, field_value, rhs_literal.value)

    if operator == "in":
        rhs_list = _require_list_literal(comparison)
        if field_value is _MISSING:
            return False
        return any(_is_strictly_equal(field_value, item.value) for item in rhs_list.items)

    if operator == "contains":
        rhs_literal = _require_scalar_literal(comparison)
        if field_value is _MISSING:
            return False
        return _evaluate_containment(field_value, rhs_literal.value)

    raise EvalError(f"Unsupported comparison operator: {operator!r}")


def _require_scalar_literal(comparison: ComparisonExpr) -> Literal:
    if not isinstance(comparison.value, Literal):
        raise EvalError(
            f"Operator {comparison.operator!r} requires a scalar literal, "
            f"got {type(comparison.value).__name__}"
        )
    return comparison.value


def _require_list_literal(comparison: ComparisonExpr) -> ListLiteral:
    if not isinstance(comparison.value, ListLiteral):
        raise EvalError(
            f"Operator {comparison.operator!r} requires a list literal, "
            f"got {type(comparison.value).__name__}"
        )
    return comparison.value


def _evaluate_ordering(operator: str, field_value: Any, rhs_value: Any) -> bool:
    both_numeric = _is_numeric(field_value) and _is_numeric(rhs_value)
    both_strings = isinstance(field_value, str) and isinstance(rhs_value, str)
    if not (both_numeric or both_strings):
        raise EvalError(
            f"Cannot apply {operator!r} to {type(field_value).__name__} "
            f"and {type(rhs_value).__name__}"
        )

    if operator == "<":
        return bool(field_value < rhs_value)
    if operator == "<=":
        return bool(field_value <= rhs_value)
    if operator == ">":
        return bool(field_value > rhs_value)
    return bool(field_value >= rhs_value)


def _evaluate_containment(field_value: Any, rhs_value: Any) -> bool:
    if isinstance(field_value, str):
        if not isinstance(rhs_value, str):
            raise EvalError(
                f"Cannot apply 'contains' to str with {type(rhs_value).__name__} right-hand side"
            )
        return rhs_value in field_value

    if isinstance(field_value, (list, tuple)):
        return any(_is_strictly_equal(element, rhs_value) for element in field_value)

    raise EvalError(f"Cannot apply 'contains' to {type(field_value).__name__}")


def _is_strictly_equal(left_value: Any, right_value: Any) -> bool:
    if isinstance(left_value, bool) or isinstance(right_value, bool):
        return (
            isinstance(left_value, bool)
            and isinstance(right_value, bool)
            and left_value is right_value
        )
    return bool(left_value == right_value)


def _is_numeric(candidate: Any) -> bool:
    return isinstance(candidate, (int, float)) and not isinstance(candidate, bool)
