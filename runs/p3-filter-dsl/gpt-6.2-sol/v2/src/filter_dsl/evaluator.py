from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from operator import ge, gt, le, lt
from typing import Any

from .ast_nodes import BinaryExpr, ComparisonExpr, Expr, ListLiteral, UnaryExpr
from .errors import EvalError
from .parser import parse


_MISSING = object()
_ORDERING = {"<": lt, "<=": le, ">": gt, ">=": ge}


def _resolve(record: Mapping[str, Any], path: tuple[str, ...]) -> Any:
    current: Any = record
    for key in path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]
    return current


def _equal(left: Any, right: Any) -> bool:
    if left is None or right is None:
        return left is right
    if isinstance(left, bool) != isinstance(right, bool):
        return False
    return bool(left == right)


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _contains(container: Any, item: Any) -> bool:
    if isinstance(container, str) and isinstance(item, str):
        return item in container
    if isinstance(container, (list, tuple)):
        return any(_equal(element, item) for element in container)
    raise EvalError("Expected a string and substring or a list or tuple and an item")


def _compare(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    left = _resolve(record, expr.field.path)
    operator = expr.operator
    if left is _MISSING:
        return operator == "!="

    if isinstance(expr.value, ListLiteral):
        return any(_equal(left, item.value) for item in expr.value.items)

    right = expr.value.value
    if operator == "==":
        return _equal(left, right)
    if operator == "!=":
        return not _equal(left, right)
    if operator == "contains":
        return _contains(left, right)

    if (_is_number(left) and _is_number(right)) or (
        isinstance(left, str) and isinstance(right, str)
    ):
        return bool(_ORDERING[operator](left, right))

    raise EvalError(f"Cannot compare {type(left).__name__} and {type(right).__name__} with {operator}")


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    if isinstance(expr, UnaryExpr):
        return not evaluate(expr.operand, record)
    if isinstance(expr, BinaryExpr):
        if expr.operator == "AND":
            return evaluate(expr.left, record) and evaluate(expr.right, record)
        return evaluate(expr.left, record) or evaluate(expr.right, record)

    return _compare(expr, record)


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
