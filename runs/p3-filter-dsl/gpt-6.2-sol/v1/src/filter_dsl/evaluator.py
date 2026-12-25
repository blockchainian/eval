import operator
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, TypeGuard

from .ast_nodes import BinaryExpr, ComparisonExpr, Expr, FieldRef, ListLiteral, Literal, UnaryExpr
from .errors import EvalError
from .parser import parse


_MISSING = object()
_ORDERING = {"<": operator.lt, "<=": operator.le, ">": operator.gt, ">=": operator.ge}


def _resolve_field(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current: Any = record
    for key in field.path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]
    return current


def _is_number(candidate: object) -> TypeGuard[int | float]:
    return isinstance(candidate, (int, float)) and not isinstance(candidate, bool)


def _strictly_equal(candidate: object, literal: str | int | float | bool | None) -> bool:
    if literal is None or isinstance(literal, bool):
        return candidate is literal
    if isinstance(literal, str):
        return isinstance(candidate, str) and bool(candidate == literal)
    return _is_number(candidate) and bool(candidate == literal)


def _evaluate_comparison(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    candidate = _resolve_field(expr.field, record)
    if candidate is _MISSING:
        return expr.operator == "!="

    if expr.operator == "in" and isinstance(expr.value, ListLiteral):
        return any(_strictly_equal(candidate, literal.value) for literal in expr.value.items)
    if not isinstance(expr.value, Literal):
        raise EvalError(f"Invalid right-hand side for {expr.operator}")

    literal = expr.value.value
    match expr.operator:
        case "==":
            return _strictly_equal(candidate, literal)
        case "!=":
            return not _strictly_equal(candidate, literal)
        case "contains":
            if isinstance(candidate, str) and isinstance(literal, str):
                return literal in candidate
            if isinstance(candidate, (list, tuple)):
                return any(_strictly_equal(element, literal) for element in candidate)
            raise EvalError("Contains requires a string and a string, or a list or tuple and a literal")
        case "<" | "<=" | ">" | ">=":
            compare = _ORDERING[expr.operator]
            if _is_number(candidate) and _is_number(literal):
                return bool(compare(candidate, literal))
            if isinstance(candidate, str) and isinstance(literal, str):
                return bool(compare(candidate, literal))
            raise EvalError(f"{expr.operator} requires two numbers or two strings")
        case _:
            raise EvalError(f"Unknown comparison operator {expr.operator!r}")


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    pending: list[BinaryExpr | UnaryExpr] = []
    current = expr
    while True:
        while not isinstance(current, ComparisonExpr):
            pending.append(current)
            if isinstance(current, BinaryExpr):
                current = current.left
            else:
                current = current.operand

        matched = _evaluate_comparison(current, record)
        while pending:
            parent = pending.pop()
            if isinstance(parent, UnaryExpr):
                matched = not matched
            elif (parent.operator == "AND" and matched) or (parent.operator == "OR" and not matched):
                current = parent.right
                break
        else:
            return matched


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
