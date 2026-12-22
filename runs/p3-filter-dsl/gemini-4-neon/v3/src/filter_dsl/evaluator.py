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

_MISSING: Any = object()


def _resolve_field(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current: Any = record
    for segment in field.path:
        if not isinstance(current, Mapping) or segment not in current:
            return _MISSING
        current = current[segment]
    return current


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _strict_equal(left: Any, right: Any) -> bool:
    if isinstance(left, bool) or isinstance(right, bool):
        return type(left) is type(right) and left == right
    return bool(left == right)


def _evaluate_ordering(operator: str, field_value: Any, target_value: Any) -> bool:
    both_numbers = _is_number(field_value) and _is_number(target_value)
    both_strings = isinstance(field_value, str) and isinstance(target_value, str)
    if not (both_numbers or both_strings):
        raise EvalError(
            f"Operator '{operator}' requires two numbers or two strings, "
            f"got {type(field_value).__name__} and {type(target_value).__name__}"
        )

    if operator == "<":
        return bool(field_value < target_value)
    if operator == "<=":
        return bool(field_value <= target_value)
    if operator == ">":
        return bool(field_value > target_value)
    if operator == ">=":
        return bool(field_value >= target_value)

    raise EvalError(f"Unsupported ordering operator: {operator}")


def _evaluate_comparison(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    field_value = _resolve_field(expr.field, record)
    operator = expr.operator

    if operator == "==":
        if not isinstance(expr.value, Literal):
            raise EvalError("Operator '==' requires a Literal operand")
        if field_value is _MISSING:
            return False
        return _strict_equal(field_value, expr.value.value)

    if operator == "!=":
        if not isinstance(expr.value, Literal):
            raise EvalError("Operator '!=' requires a Literal operand")
        if field_value is _MISSING:
            return True
        return not _strict_equal(field_value, expr.value.value)

    if operator in ("<", "<=", ">", ">="):
        if not isinstance(expr.value, Literal):
            raise EvalError(f"Operator '{operator}' requires a Literal operand")
        if field_value is _MISSING:
            return False
        return _evaluate_ordering(operator, field_value, expr.value.value)

    if operator == "in":
        if not isinstance(expr.value, ListLiteral):
            raise EvalError("Operator 'in' requires a ListLiteral operand")
        if field_value is _MISSING:
            return False
        return any(_strict_equal(field_value, item.value) for item in expr.value.items)

    if operator == "contains":
        if not isinstance(expr.value, Literal):
            raise EvalError("Operator 'contains' requires a Literal operand")
        if field_value is _MISSING:
            return False
        target_value = expr.value.value
        if isinstance(field_value, str):
            if not isinstance(target_value, str):
                raise EvalError(
                    f"String 'contains' requires a string operand, got {type(target_value).__name__}"
                )
            return target_value in field_value
        if isinstance(field_value, (list, tuple)):
            return any(_strict_equal(element, target_value) for element in field_value)
        raise EvalError(
            f"Operator 'contains' requires a string, list, or tuple field, "
            f"got {type(field_value).__name__}"
        )

    raise EvalError(f"Unsupported comparison operator: {operator}")


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    """Evaluate a parsed filter expression against a mapping record."""
    stack: list[tuple[str, Expr | None]] = []
    current: Expr | None = expr
    result = False

    while True:
        if current is not None:
            if isinstance(current, ComparisonExpr):
                result = _evaluate_comparison(current, record)
                current = None
            elif isinstance(current, UnaryExpr):
                if current.operator != "NOT":
                    raise EvalError(f"Unsupported unary operator: {current.operator}")
                stack.append(("NOT", None))
                current = current.operand
            elif isinstance(current, BinaryExpr):
                if current.operator == "AND":
                    stack.append(("AND", current.right))
                    current = current.left
                elif current.operator == "OR":
                    stack.append(("OR", current.right))
                    current = current.left
                else:
                    raise EvalError(f"Unsupported binary operator: {current.operator}")
            else:
                raise EvalError(f"Unsupported expression node: {type(current).__name__}")
        else:
            if not stack:
                return result
            pending_op, right_expr = stack.pop()
            if pending_op == "NOT":
                result = not result
            elif pending_op == "AND":
                if result:
                    current = right_expr
            elif pending_op == "OR":
                if not result:
                    current = right_expr


@dataclass(frozen=True)
class CompiledFilter:
    source: str
    ast: Expr

    def matches(self, record: Mapping[str, Any]) -> bool:
        return evaluate(self.ast, record)

    def filter_records(self, records: Iterable[Mapping[str, Any]]) -> list[Mapping[str, Any]]:
        return [record for record in records if self.matches(record)]


def compile_filter(source: str) -> CompiledFilter:
    """Compile filter DSL source text into a reusable CompiledFilter."""
    return CompiledFilter(source=source, ast=parse(source))
