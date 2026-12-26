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

_MISSING: object = object()


def _is_number(candidate: Any) -> bool:
    return isinstance(candidate, (int, float)) and not isinstance(candidate, bool)


def _are_strictly_equal(left: Any, right: Any) -> bool:
    if isinstance(left, bool) or isinstance(right, bool):
        return isinstance(left, bool) and isinstance(right, bool) and left is right

    return bool(left == right)


def _resolve_field(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current: Any = record
    for segment in field.path:
        if isinstance(current, Mapping) and segment in current:
            current = current[segment]
        else:
            return _MISSING

    return current


def _compare_ordered(operator: str, left: Any, right: Any) -> bool:
    both_numeric = _is_number(left) and _is_number(right)
    both_strings = isinstance(left, str) and isinstance(right, str)
    if not (both_numeric or both_strings):
        raise EvalError(
            f"Operator '{operator}' requires two numbers or two strings, "
            f"got {type(left).__name__} and {type(right).__name__}"
        )

    if operator == "<":
        return bool(left < right)
    if operator == "<=":
        return bool(left <= right)
    if operator == ">":
        return bool(left > right)
    return bool(left >= right)


def _evaluate_membership(field_value: Any, rhs: Literal | ListLiteral) -> bool:
    if field_value is _MISSING:
        return False

    if not isinstance(rhs, ListLiteral):
        raise EvalError("Operator 'in' requires a list literal")

    return any(_are_strictly_equal(field_value, item.value) for item in rhs.items)


def _evaluate_containment(field_value: Any, rhs: Literal | ListLiteral) -> bool:
    if field_value is _MISSING:
        return False

    if not isinstance(rhs, Literal):
        raise EvalError("Operator 'contains' requires a literal value")

    rhs_value = rhs.value
    if isinstance(field_value, str):
        if not isinstance(rhs_value, str):
            raise EvalError(
                "Operator 'contains' on a string field requires a string literal, "
                f"got {type(rhs_value).__name__}"
            )
        return rhs_value in field_value

    if isinstance(field_value, (list, tuple)):
        return any(_are_strictly_equal(element, rhs_value) for element in field_value)

    raise EvalError(
        f"Operator 'contains' is not supported for field type {type(field_value).__name__}"
    )


def _evaluate_comparison(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    field_value = _resolve_field(expr.field, record)
    operator = expr.operator

    if operator in ("==", "!="):
        if field_value is _MISSING:
            return operator == "!="
        if not isinstance(expr.value, Literal):
            raise EvalError(f"Operator '{operator}' requires a literal value")
        is_equal = _are_strictly_equal(field_value, expr.value.value)
        return is_equal if operator == "==" else not is_equal

    if operator in ("<", "<=", ">", ">="):
        if field_value is _MISSING:
            return False
        if not isinstance(expr.value, Literal):
            raise EvalError(f"Operator '{operator}' requires a literal value")
        return _compare_ordered(operator, field_value, expr.value.value)

    if operator == "in":
        return _evaluate_membership(field_value, expr.value)

    if operator == "contains":
        return _evaluate_containment(field_value, expr.value)

    raise EvalError(f"Unsupported comparison operator: {operator!r}")


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    continuations: list[tuple[str, Expr | None]] = []
    current_expr: Expr = expr

    while True:
        # Descend through unary and left binary branches until a leaf comparison is reached.
        while True:
            if isinstance(current_expr, ComparisonExpr):
                result = _evaluate_comparison(current_expr, record)
                break

            if isinstance(current_expr, UnaryExpr):
                if current_expr.operator != "NOT":
                    raise EvalError(
                        f"Unsupported unary operator: {current_expr.operator!r}"
                    )
                continuations.append(("NOT", None))
                current_expr = current_expr.operand
                continue

            if isinstance(current_expr, BinaryExpr):
                if current_expr.operator not in ("AND", "OR"):
                    raise EvalError(
                        f"Unsupported binary operator: {current_expr.operator!r}"
                    )
                continuations.append((current_expr.operator, current_expr.right))
                current_expr = current_expr.left
                continue

            raise EvalError(
                f"Unsupported expression node: {type(current_expr).__name__}"
            )

        # Unwind pending continuations, short-circuiting or tail-switching to right branches.
        next_expr: Expr | None = None
        while continuations:
            pending_operator, right_expr = continuations.pop()

            if pending_operator == "NOT":
                result = not result
                continue

            if pending_operator == "AND":
                if not result:
                    continue
                next_expr = right_expr
                break

            if pending_operator == "OR":
                if result:
                    continue
                next_expr = right_expr
                break

        if next_expr is None:
            return result

        current_expr = next_expr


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
        return [record for record in records if self.matches(record)]


def compile_filter(source: str) -> CompiledFilter:
    return CompiledFilter(source=source, ast=parse(source))
