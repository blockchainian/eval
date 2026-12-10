import operator
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, TypeGuard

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
_ORDERING = {"<": operator.lt, "<=": operator.le, ">": operator.gt, ">=": operator.ge}


def _resolve(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current: Any = record
    for key in field.path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING

        current = current[key]

    return current


def _numeric(value: Any) -> TypeGuard[int | float]:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _strict_equal(value: Any, literal: str | int | float | bool | None) -> bool:
    if literal is None:
        return value is None
    if isinstance(literal, bool):
        return value is literal
    if isinstance(literal, str):
        return isinstance(value, str) and value == literal

    return _numeric(value) and value == literal


def _compare(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    value = _resolve(expr.field, record)
    op = expr.operator
    if value is _MISSING:
        return op == "!="

    if op == "in":
        if not isinstance(expr.value, ListLiteral):
            raise EvalError("'in' requires a list literal")

        return any(_strict_equal(value, item.value) for item in expr.value.items)

    if not isinstance(expr.value, Literal):
        raise EvalError(f"{op!r} requires a scalar literal")

    rhs = expr.value.value
    if op == "==":
        return _strict_equal(value, rhs)
    if op == "!=":
        return not _strict_equal(value, rhs)

    if op == "contains":
        if isinstance(value, str) and isinstance(rhs, str):
            return rhs in value
        if isinstance(value, (list, tuple)):
            return any(_strict_equal(item, rhs) for item in value)

        raise EvalError("'contains' requires two strings or a list or tuple field")

    if op in _ORDERING:
        if (_numeric(value) and _numeric(rhs)) or (
            isinstance(value, str) and isinstance(rhs, str)
        ):
            return _ORDERING[op](value, rhs)

        raise EvalError(f"{op!r} requires two numbers or two strings")

    raise EvalError(f"Unknown comparison operator {op!r}")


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

    raise EvalError(f"Unknown expression {expr!r}")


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
