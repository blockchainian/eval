import operator
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any

from .ast_nodes import BinaryExpr, ComparisonExpr, Expr, FieldRef, ListLiteral, UnaryExpr
from .errors import EvalError
from .parser import parse

_MISSING = object()
_ORDERING = {
    "<": operator.lt,
    "<=": operator.le,
    ">": operator.gt,
    ">=": operator.ge,
}


def _resolve(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current: Any = record
    for key in field.path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]

    return current


def _equal(left: object, right: object) -> bool:
    if isinstance(left, bool) or isinstance(right, bool):
        return left is right

    return left == right


def _is_number(value: object) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _contains(value: object, item: object) -> bool:
    if isinstance(value, str):
        if not isinstance(item, str):
            raise EvalError("String containment requires a string literal")
        return item in value

    if isinstance(value, (list, tuple)):
        return any(_equal(element, item) for element in value)

    raise EvalError("Containment requires a string, list, or tuple field")


def _compare(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    left = _resolve(expr.field, record)
    op = expr.operator
    if left is _MISSING:
        return op == "!="

    if isinstance(expr.value, ListLiteral):
        if op != "in":
            raise EvalError("Only 'in' accepts a list literal")
        return any(_equal(left, item.value) for item in expr.value.items)

    right = expr.value.value
    if op == "==":
        return _equal(left, right)
    if op == "!=":
        return not _equal(left, right)
    if op == "contains":
        return _contains(left, right)

    if op not in _ORDERING:
        raise EvalError(f"Invalid comparison operator: {op}")
    if (_is_number(left) and _is_number(right)) or (
        isinstance(left, str) and isinstance(right, str)
    ):
        return _ORDERING[op](left, right)

    raise EvalError(f"Operator {op} requires two numbers or two strings")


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

    raise EvalError("Invalid filter expression")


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
    return CompiledFilter(source, parse(source))
