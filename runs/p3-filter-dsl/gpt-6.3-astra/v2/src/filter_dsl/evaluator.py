import operator
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any

from .ast_nodes import BinaryExpr, ComparisonExpr, Expr, FieldRef, ListLiteral, UnaryExpr
from .errors import EvalError
from .parser import parse


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    # Each pending binary expression still needs a decision about its right side.
    pending: list[UnaryExpr | BinaryExpr] = []
    while True:
        while not isinstance(expr, ComparisonExpr):
            pending.append(expr)
            expr = expr.operand if isinstance(expr, UnaryExpr) else expr.left

        result = _evaluate_comparison(expr, record)
        while pending:
            parent = pending.pop()
            if isinstance(parent, UnaryExpr):
                result = not result
            elif parent.operator == "AND" and result:
                expr = parent.right
                break
            elif parent.operator == "OR" and not result:
                expr = parent.right
                break
        else:
            return result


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


_MISSING = object()
_ORDERING = {"<": operator.lt, "<=": operator.le, ">": operator.gt, ">=": operator.ge}


def _evaluate_comparison(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    actual = _resolve_field(expr.field, record)
    op = expr.operator
    if actual is _MISSING:
        return op == "!="

    if isinstance(expr.value, ListLiteral):
        return any(_strictly_equal(actual, literal.value) for literal in expr.value.items)

    expected = expr.value.value
    if op == "==":
        return _strictly_equal(actual, expected)
    if op == "!=":
        return not _strictly_equal(actual, expected)
    if op == "contains":
        if isinstance(actual, str) and isinstance(expected, str):
            return expected in actual
        if isinstance(actual, (list, tuple)):
            return any(_strictly_equal(element, expected) for element in actual)
        raise EvalError("Expected two strings or a list or tuple on the left of contains")

    both_strings = isinstance(actual, str) and isinstance(expected, str)
    if not both_strings and not (_is_number(actual) and _is_number(expected)):
        raise EvalError(f"Expected two numbers or two strings for {op}")
    return bool(_ORDERING[op](actual, expected))


def _resolve_field(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current: Any = record
    for key in field.path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]
    return current


def _strictly_equal(left: Any, right: Any) -> bool:
    if isinstance(left, bool) or isinstance(right, bool):
        return left is right
    return bool(left == right)


def _is_number(operand: Any) -> bool:
    return isinstance(operand, (int, float)) and not isinstance(operand, bool)
