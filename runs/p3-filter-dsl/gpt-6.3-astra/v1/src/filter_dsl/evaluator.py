import operator
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any

from .ast_nodes import BinaryExpr, ComparisonExpr, Expr, FieldRef, ListLiteral, UnaryExpr
from .errors import EvalError
from .parser import parse


_MISSING = object()
_ORDERING = {"<": operator.lt, "<=": operator.le, ">": operator.gt, ">=": operator.ge}


def _resolve(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current: Any = record
    for key in field.path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]
    return current


def _strictly_equal(left: Any, right: Any) -> bool:
    if isinstance(left, bool) != isinstance(right, bool):
        return False
    return bool(left == right)


def _is_number(operand: Any) -> bool:
    return isinstance(operand, (int, float)) and not isinstance(operand, bool)


def _compare(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    field = _resolve(expr.field, record)
    op = expr.operator
    if field is _MISSING:
        return op == "!="

    if isinstance(expr.value, ListLiteral):
        if op != "in":
            raise EvalError(f"Unexpected list after {op}")
        return any(_strictly_equal(field, literal.value) for literal in expr.value.items)

    rhs = expr.value.value
    if op == "==":
        return _strictly_equal(field, rhs)
    if op == "!=":
        return not _strictly_equal(field, rhs)

    if op == "contains":
        if isinstance(field, str) and isinstance(rhs, str):
            return rhs in field
        if isinstance(field, (list, tuple)):
            return any(_strictly_equal(element, rhs) for element in field)
    elif op in _ORDERING:
        both_numbers = _is_number(field) and _is_number(rhs)
        both_strings = isinstance(field, str) and isinstance(rhs, str)
        if both_numbers or both_strings:
            return bool(_ORDERING[op](field, rhs))

    raise EvalError(f"Cannot apply {op} to {type(field).__name__} and {type(rhs).__name__}")


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    pending: list[UnaryExpr | BinaryExpr] = []
    while True:
        # Descend to the next comparison without touching any right branches.
        while not isinstance(expr, ComparisonExpr):
            pending.append(expr)
            expr = expr.operand if isinstance(expr, UnaryExpr) else expr.left

        result = _compare(expr, record)
        while pending:
            parent = pending.pop()
            if isinstance(parent, UnaryExpr):
                result = not result
            elif (parent.operator == "AND" and result) or (
                parent.operator == "OR" and not result
            ):
                # The right branch now determines the result of this entire node.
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

    def filter_records(
        self, records: Iterable[Mapping[str, Any]]
    ) -> list[Mapping[str, Any]]:
        return [record for record in records if self.matches(record)]


def compile_filter(source: str) -> CompiledFilter:
    return CompiledFilter(source, parse(source))
