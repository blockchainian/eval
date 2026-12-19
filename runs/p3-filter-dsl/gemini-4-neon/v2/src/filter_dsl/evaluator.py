from __future__ import annotations

from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass
import operator as op_module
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

_ORDER_OPS: dict[str, Callable[[Any, Any], bool]] = {
    "<": op_module.lt,
    "<=": op_module.le,
    ">": op_module.gt,
    ">=": op_module.ge,
}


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
    if isinstance(left, bool) != isinstance(right, bool):
        return False
    return bool(left == right)


def _evaluate_comparison(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    field_value = _resolve_field(expr.field, record)
    operator = expr.operator

    if operator in ("==", "!="):
        if not isinstance(expr.value, Literal):
            raise EvalError(f"Operator '{operator}' requires a literal value")

        if field_value is _MISSING:
            return operator == "!="

        matched = _strict_equals(field_value, expr.value.value)
        return matched if operator == "==" else not matched

    order_fn = _ORDER_OPS.get(operator)
    if order_fn is not None:
        if not isinstance(expr.value, Literal):
            raise EvalError(f"Operator '{operator}' requires a literal value")

        if field_value is _MISSING:
            return False

        rhs_value = expr.value.value
        if (_is_number(field_value) and _is_number(rhs_value)) or (
            isinstance(field_value, str) and isinstance(rhs_value, str)
        ):
            return order_fn(field_value, rhs_value)

        raise EvalError(
            f"Cannot compare {type(field_value).__name__} and {type(rhs_value).__name__} with '{operator}'"
        )

    if operator == "in":
        if not isinstance(expr.value, ListLiteral):
            raise EvalError("Operator 'in' requires a list literal")

        if field_value is _MISSING:
            return False

        return any(_strict_equals(field_value, item.value) for item in expr.value.items)

    if operator == "contains":
        if not isinstance(expr.value, Literal):
            raise EvalError("Operator 'contains' requires a literal value")

        if field_value is _MISSING:
            return False

        rhs_value = expr.value.value
        if isinstance(field_value, str):
            if not isinstance(rhs_value, str):
                raise EvalError(
                    f"String 'contains' requires a string operand, got {type(rhs_value).__name__}"
                )
            return rhs_value in field_value

        if isinstance(field_value, (list, tuple)):
            return any(_strict_equals(element, rhs_value) for element in field_value)

        raise EvalError(
            f"Operator 'contains' is not supported for {type(field_value).__name__}"
        )

    raise EvalError(f"Unsupported comparison operator '{operator}'")


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    if isinstance(expr, ComparisonExpr):
        return _evaluate_comparison(expr, record)

    if isinstance(expr, UnaryExpr):
        if expr.operator == "NOT":
            return not evaluate(expr.operand, record)
        raise EvalError(f"Unsupported unary operator '{expr.operator}'")

    if isinstance(expr, BinaryExpr):
        if expr.operator == "AND":
            return evaluate(expr.left, record) and evaluate(expr.right, record)
        if expr.operator == "OR":
            return evaluate(expr.left, record) or evaluate(expr.right, record)
        raise EvalError(f"Unsupported binary operator '{expr.operator}'")

    raise EvalError(f"Unsupported expression type {type(expr).__name__}")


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
