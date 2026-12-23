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


def _strict_equal(left: object, right: object) -> bool:
    if isinstance(left, bool) != isinstance(right, bool):
        return False
    return bool(left == right)


def _is_number(operand: object) -> bool:
    return isinstance(operand, (int, float)) and not isinstance(operand, bool)


def _contains(container: object, target: object) -> bool:
    if isinstance(container, str):
        if not isinstance(target, str):
            raise EvalError("String containment requires a string literal")
        return target in container
    if isinstance(container, (list, tuple)):
        return any(_strict_equal(element, target) for element in container)
    raise EvalError("Containment requires a string, list or tuple field")


def _compare(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    actual = _resolve(expr.field, record)
    op = expr.operator
    if actual is _MISSING:
        return op == "!="

    if isinstance(expr.value, ListLiteral):
        if op != "in":
            raise EvalError("Only 'in' accepts a list literal")
        return any(_strict_equal(actual, literal.value) for literal in expr.value.items)

    expected = expr.value.value
    if op == "==":
        return _strict_equal(actual, expected)
    if op == "!=":
        return not _strict_equal(actual, expected)
    if op == "contains":
        return _contains(actual, expected)

    if op not in _ORDERING:
        raise EvalError(f"Invalid comparison with scalar literal: {op}")
    both_strings = isinstance(actual, str) and isinstance(expected, str)
    if not both_strings and not (_is_number(actual) and _is_number(expected)):
        raise EvalError(f"Operator {op} requires two numbers or two strings")
    return bool(_ORDERING[op](actual, expected))


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    pending: list[BinaryExpr | UnaryExpr] = []
    while True:
        # Descend only into the first operand until a comparison is reached.
        while not isinstance(expr, ComparisonExpr):
            pending.append(expr)
            expr = expr.operand if isinstance(expr, UnaryExpr) else expr.left

        result = _compare(expr, record)
        while pending:
            parent = pending.pop()
            if isinstance(parent, UnaryExpr):
                result = not result
                continue

            if (parent.operator == "AND" and result) or (
                parent.operator == "OR" and not result
            ):
                # The right operand alone now determines the parent's result.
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
