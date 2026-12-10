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

_MISSING = object()


def _resolve_field(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current: Any = record
    for key in field.path:
        if isinstance(current, Mapping) and key in current:
            current = current[key]
        else:
            return _MISSING
    return current


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _strict_equals(left: Any, right: Any) -> bool:
    if isinstance(left, bool) or isinstance(right, bool):
        return isinstance(left, bool) and isinstance(right, bool) and left is right
    return bool(left == right)


def _compare_order(operator: str, left: Any, right: Any) -> bool:
    if (_is_number(left) and _is_number(right)) or (
        isinstance(left, str) and isinstance(right, str)
    ):
        if operator == "<":
            return bool(left < right)
        if operator == "<=":
            return bool(left <= right)
        if operator == ">":
            return bool(left > right)
        if operator == ">=":
            return bool(left >= right)
    raise EvalError(
        f"Operator {operator!r} is not supported for types "
        f"{type(left).__name__} and {type(right).__name__}"
    )


def _evaluate_comparison(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    field_value = _resolve_field(expr.field, record)
    operator = expr.operator

    if field_value is _MISSING:
        return operator == "!="

    if operator == "==":
        if not isinstance(expr.value, Literal):
            raise EvalError("Operator '==' requires a Literal RHS")
        return _strict_equals(field_value, expr.value.value)

    if operator == "!=":
        if not isinstance(expr.value, Literal):
            raise EvalError("Operator '!=' requires a Literal RHS")
        return not _strict_equals(field_value, expr.value.value)

    if operator in ("<", "<=", ">", ">="):
        if not isinstance(expr.value, Literal):
            raise EvalError(f"Operator {operator!r} requires a Literal RHS")
        return _compare_order(operator, field_value, expr.value.value)

    if operator == "in":
        if not isinstance(expr.value, ListLiteral):
            raise EvalError("Operator 'in' requires a ListLiteral RHS")
        return any(
            _strict_equals(field_value, item.value) for item in expr.value.items
        )

    if operator == "contains":
        if not isinstance(expr.value, Literal):
            raise EvalError("Operator 'contains' requires a Literal RHS")
        rhs = expr.value.value
        if isinstance(field_value, str):
            if not isinstance(rhs, str):
                raise EvalError(
                    f"Operator 'contains' on str requires str RHS, got {type(rhs).__name__}"
                )
            return rhs in field_value
        if isinstance(field_value, (list, tuple)):
            return any(_strict_equals(elem, rhs) for elem in field_value)
        raise EvalError(
            f"Operator 'contains' is not supported for type {type(field_value).__name__}"
        )

    raise EvalError(f"Unsupported comparison operator {operator!r}")


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    if isinstance(expr, ComparisonExpr):
        return _evaluate_comparison(expr, record)
    if isinstance(expr, UnaryExpr):
        if expr.operator == "NOT":
            return not evaluate(expr.operand, record)
        raise EvalError(f"Unsupported unary operator {expr.operator!r}")
    if isinstance(expr, BinaryExpr):
        if expr.operator == "AND":
            return evaluate(expr.left, record) and evaluate(expr.right, record)
        if expr.operator == "OR":
            return evaluate(expr.left, record) or evaluate(expr.right, record)
        raise EvalError(f"Unsupported binary operator {expr.operator!r}")
    raise EvalError(f"Unsupported expression node {type(expr).__name__}")


@dataclass(frozen=True)
class CompiledFilter:
    source: str
    ast: Expr

    def matches(self, record: Mapping[str, Any]) -> bool:
        return evaluate(self.ast, record)

    def filter_records(
        self, records: Iterable[Mapping[str, Any]]
    ) -> list[Mapping[str, Any]]:
        return [record for record in records if self.matches(record)]


def compile_filter(source: str) -> CompiledFilter:
    return CompiledFilter(source=source, ast=parse(source))
