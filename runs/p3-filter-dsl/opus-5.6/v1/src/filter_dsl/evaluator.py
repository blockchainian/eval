"""Evaluate parsed filter expressions against mapping records."""

import operator
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass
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


class _Missing:
    """Type of the sentinel for a field that is absent from the record."""


_MISSING = _Missing()

_ORDERING_FUNCTIONS: dict[str, Callable[[Any, Any], bool]] = {
    "<": operator.lt,
    "<=": operator.le,
    ">": operator.gt,
    ">=": operator.ge,
}


@dataclass(frozen=True)
class CompiledFilter:
    """A parsed filter that can be applied to many records."""

    source: str
    ast: Expr

    def matches(self, record: Mapping[str, Any]) -> bool:
        return evaluate(self.ast, record)

    def filter_records(
        self, records: Iterable[Mapping[str, Any]]
    ) -> list[Mapping[str, Any]]:
        return [record for record in records if self.matches(record)]


def compile_filter(source: str) -> CompiledFilter:
    """Parse source once so that it can be matched repeatedly."""
    return CompiledFilter(source, parse(source))


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    """Return whether record satisfies expr."""
    match expr:
        case ComparisonExpr():
            return _evaluate_comparison(expr, record)
        case UnaryExpr(operator="NOT", operand=operand):
            return not evaluate(operand, record)
        case BinaryExpr(operator="AND", left=left, right=right):
            return evaluate(left, record) and evaluate(right, record)
        case BinaryExpr(operator="OR", left=left, right=right):
            return evaluate(left, record) or evaluate(right, record)
        case _:
            raise EvalError(f"Unsupported expression: {expr!r}")


def _evaluate_comparison(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    field_value = _resolve_field(expr.field, record)
    if field_value is _MISSING:
        return expr.operator == "!="

    match expr.operator, expr.value:
        case "==", Literal(value=literal_value):
            return _strictly_equal(field_value, literal_value)
        case "!=", Literal(value=literal_value):
            return not _strictly_equal(field_value, literal_value)
        case ("<" | "<=" | ">" | ">="), Literal(value=literal_value):
            return _compare_order(expr.operator, field_value, literal_value)
        case "in", ListLiteral(items=items):
            return any(_strictly_equal(field_value, item.value) for item in items)
        case "contains", Literal(value=literal_value):
            return _contains(field_value, literal_value)
        case _:
            raise EvalError(f"Unsupported comparison: {expr!r}")


def _resolve_field(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current: Any = record
    for key in field.path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]
    return current


def _strictly_equal(left: Any, right: Any) -> bool:
    """Compare values without treating bool as a number."""
    if isinstance(left, bool) != isinstance(right, bool):
        return False
    return bool(left == right)


def _compare_order(operator_symbol: str, left: Any, right: Any) -> bool:
    both_numbers = _is_number(left) and _is_number(right)
    both_strings = isinstance(left, str) and isinstance(right, str)
    if not both_numbers and not both_strings:
        raise EvalError(
            f"Cannot apply '{operator_symbol}' to "
            f"{type(left).__name__} and {type(right).__name__}"
        )
    return _ORDERING_FUNCTIONS[operator_symbol](left, right)


def _is_number(candidate: Any) -> bool:
    return isinstance(candidate, (int, float)) and not isinstance(candidate, bool)


def _contains(container: Any, literal_value: str | int | float | bool | None) -> bool:
    if isinstance(container, str):
        if not isinstance(literal_value, str):
            raise EvalError(
                f"Cannot search for {type(literal_value).__name__} in a string"
            )
        return literal_value in container

    if isinstance(container, (list, tuple)):
        return any(_strictly_equal(element, literal_value) for element in container)

    raise EvalError(f"Cannot apply 'contains' to {type(container).__name__}")
