from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from operator import ge, gt, le, lt
from typing import Any, TypeGuard

from .ast_nodes import BinaryExpr, ComparisonExpr, Expr, FieldRef, ListLiteral, Literal, UnaryExpr
from .errors import EvalError
from .parser import parse


_MISSING = object()
_ORDERING = {"<": lt, "<=": le, ">": gt, ">=": ge}


def _resolve(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current: Any = record
    for key in field.path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]
    return current


def _is_number(value: Any) -> TypeGuard[int | float]:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _strict_equal(left: Any, right: str | int | float | bool | None) -> bool:
    if right is None or isinstance(right, bool):
        return left is right
    if isinstance(right, str):
        return isinstance(left, str) and bool(left == right)
    return _is_number(left) and bool(left == right)


def _compare(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    left = _resolve(expr.field, record)
    operator = expr.operator
    if left is _MISSING:
        return operator == "!="

    if operator == "in" and isinstance(expr.value, ListLiteral):
        return any(_strict_equal(left, item.value) for item in expr.value.items)
    if not isinstance(expr.value, Literal):
        raise EvalError(f"Invalid operand for {operator!r}")
    right = expr.value.value

    if operator == "==":
        return _strict_equal(left, right)
    if operator == "!=":
        return not _strict_equal(left, right)
    if operator == "contains":
        if isinstance(left, str) and isinstance(right, str):
            return right in left
        if isinstance(left, (list, tuple)):
            return any(_strict_equal(item, right) for item in left)
        raise EvalError("Contains requires a string with a string operand, or a list or tuple")
    if operator in _ORDERING:
        if (_is_number(left) and _is_number(right)) or (
            isinstance(left, str) and isinstance(right, str)
        ):
            return bool(_ORDERING[operator](left, right))
        raise EvalError("Ordering requires two numbers or two strings")
    raise EvalError(f"Unknown comparison operator {operator!r}")


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    if isinstance(expr, ComparisonExpr):
        return _compare(expr, record)
    if isinstance(expr, UnaryExpr) and expr.operator == "NOT":
        return not evaluate(expr.operand, record)
    if isinstance(expr, BinaryExpr):
        if expr.operator == "AND":
            return evaluate(expr.left, record) and evaluate(expr.right, record)
        if expr.operator == "OR":
            return evaluate(expr.left, record) or evaluate(expr.right, record)
    raise EvalError(f"Invalid expression {expr!r}")


@dataclass(frozen=True)
class CompiledFilter:
    source: str
    ast: Expr

    def matches(self, record: Mapping[str, Any]) -> bool:
        return evaluate(self.ast, record)

    def filter_records(self, records: Iterable[Mapping[str, Any]]) -> list[Mapping[str, Any]]:
        return [record for record in records if self.matches(record)]


def compile_filter(source: str) -> CompiledFilter:
    return CompiledFilter(source, parse(source))
