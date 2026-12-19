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


def _resolve_field(field: FieldRef, record: Mapping[str, Any]) -> Any:
    if not field.path:
        return _MISSING

    current: Any = record
    for key in field.path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]

    return current


def _is_numeric(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _equals_strictly(left: Any, right: Any) -> bool:
    if isinstance(left, bool) or isinstance(right, bool):
        return type(left) is type(right) and left == right

    return bool(left == right)


def _compare_ordered(operator: str, left: Any, right: Any) -> bool:
    both_numeric = _is_numeric(left) and _is_numeric(right)
    both_strings = isinstance(left, str) and isinstance(right, str)

    if not (both_numeric or both_strings):
        raise EvalError(
            f"Operator '{operator}' is not supported for types "
            f"{type(left).__name__} and {type(right).__name__}"
        )

    if operator == "<":
        return bool(left < right)
    if operator == "<=":
        return bool(left <= right)
    if operator == ">":
        return bool(left > right)
    if operator == ">=":
        return bool(left >= right)

    raise EvalError(f"Unsupported ordering operator: {operator!r}")


def _evaluate_contains(field_value: Any, rhs: Any) -> bool:
    if isinstance(field_value, str):
        if not isinstance(rhs, str):
            raise EvalError(
                f"Operator 'contains' on str requires str right-hand side, "
                f"got {type(rhs).__name__}"
            )
        return rhs in field_value

    if isinstance(field_value, (list, tuple)):
        return any(_equals_strictly(element, rhs) for element in field_value)

    raise EvalError(
        f"Operator 'contains' is not supported for field type "
        f"{type(field_value).__name__}"
    )


def _evaluate_comparison(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    operator = expr.operator
    field_value = _resolve_field(expr.field, record)

    if operator == "in":
        if not isinstance(expr.value, ListLiteral):
            raise EvalError("Operator 'in' requires a ListLiteral right-hand side")
        if field_value is _MISSING:
            return False
        return any(
            _equals_strictly(field_value, item.value) for item in expr.value.items
        )

    if operator == "contains":
        if not isinstance(expr.value, Literal):
            raise EvalError("Operator 'contains' requires a Literal right-hand side")
        if field_value is _MISSING:
            return False
        return _evaluate_contains(field_value, expr.value.value)

    if operator == "==":
        if not isinstance(expr.value, Literal):
            raise EvalError("Operator '==' requires a Literal right-hand side")
        if field_value is _MISSING:
            return False
        return _equals_strictly(field_value, expr.value.value)

    if operator == "!=":
        if not isinstance(expr.value, Literal):
            raise EvalError("Operator '!=' requires a Literal right-hand side")
        if field_value is _MISSING:
            return True
        return not _equals_strictly(field_value, expr.value.value)

    if operator in ("<", "<=", ">", ">="):
        if not isinstance(expr.value, Literal):
            raise EvalError(
                f"Operator '{operator}' requires a Literal right-hand side"
            )
        if field_value is _MISSING:
            return False
        return _compare_ordered(operator, field_value, expr.value.value)

    raise EvalError(f"Unsupported comparison operator: {operator!r}")


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    if isinstance(expr, ComparisonExpr):
        return _evaluate_comparison(expr, record)

    if isinstance(expr, UnaryExpr):
        if expr.operator == "NOT":
            return not evaluate(expr.operand, record)
        raise EvalError(f"Unsupported unary operator: {expr.operator!r}")

    if isinstance(expr, BinaryExpr):
        if expr.operator == "AND":
            if not evaluate(expr.left, record):
                return False
            return evaluate(expr.right, record)

        if expr.operator == "OR":
            if evaluate(expr.left, record):
                return True
            return evaluate(expr.right, record)

        raise EvalError(f"Unsupported binary operator: {expr.operator!r}")

    raise EvalError(f"Unsupported expression node: {type(expr).__name__}")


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
    ast = parse(source)
    return CompiledFilter(source=source, ast=ast)
