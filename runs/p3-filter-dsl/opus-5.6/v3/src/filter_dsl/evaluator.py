"""Evaluation of filter ASTs against mapping records."""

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

_MISSING = object()

_ORDERING_OPERATORS: dict[str, Callable[[Any, Any], bool]] = {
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
        """Return the matching records in their original order."""
        return [record for record in records if self.matches(record)]


def compile_filter(source: str) -> CompiledFilter:
    """Parse ``source`` once into a reusable filter."""
    return CompiledFilter(source, parse(source))


def evaluate(expr: Expr, record: Mapping[str, Any]) -> bool:
    """Return whether ``record`` satisfies ``expr``.

    The tree is walked with an explicit stack, so long operator chains and deep
    nesting cannot exceed the interpreter's recursion limit.
    """
    # Operators whose operand (NOT) or left side (AND, OR) is being evaluated.
    waiting: list[UnaryExpr | BinaryExpr] = []
    current = expr

    while True:
        # Descend to the first comparison.
        while not isinstance(current, ComparisonExpr):
            waiting.append(current)
            current = current.operand if isinstance(current, UnaryExpr) else current.left

        result = _evaluate_comparison(current, record)

        # Apply the result upwards until some operator needs its right side.
        # That operator is already off the stack: its right side decides it.
        while waiting:
            parent = waiting.pop()
            if isinstance(parent, UnaryExpr):
                result = not result
            elif _needs_right_side(parent, result):
                current = parent.right
                break
        else:
            return result


def _needs_right_side(expr: BinaryExpr, left_result: bool) -> bool:
    if expr.operator == "AND":
        return left_result
    if expr.operator == "OR":
        return not left_result
    raise EvalError(f"Unknown boolean operator {expr.operator!r}")


def _evaluate_comparison(expr: ComparisonExpr, record: Mapping[str, Any]) -> bool:
    field_value = _resolve_field(expr.field, record)
    if field_value is _MISSING:
        return expr.operator == "!="

    match expr.operator, expr.value:
        case "==", Literal(value=expected):
            return _strictly_equal(field_value, expected)
        case "!=", Literal(value=expected):
            return not _strictly_equal(field_value, expected)
        case "in", ListLiteral(items=items):
            return any(_strictly_equal(field_value, item.value) for item in items)
        case "contains", Literal(value=expected):
            return _contains(field_value, expected)
        case ordering, Literal(value=bound) if ordering in _ORDERING_OPERATORS:
            return _compare_order(ordering, field_value, bound)
        case _:
            raise EvalError(
                f"Operator {expr.operator!r} does not accept "
                f"a {type(expr.value).__name__} operand"
            )


def _resolve_field(field: FieldRef, record: Mapping[str, Any]) -> Any:
    current: Any = record
    for key in field.path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]
    return current


def _strictly_equal(left: Any, right: Any) -> bool:
    """Compare like ``==``, except that a bool only ever equals a bool."""
    if isinstance(left, bool) != isinstance(right, bool):
        return False
    return bool(left == right)


def _compare_order(ordering: str, field_value: Any, bound: Any) -> bool:
    both_numbers = _is_number(field_value) and _is_number(bound)
    both_strings = isinstance(field_value, str) and isinstance(bound, str)
    if not both_numbers and not both_strings:
        raise EvalError(
            f"Cannot order {type(field_value).__name__} "
            f"and {type(bound).__name__} with {ordering!r}"
        )
    return _ORDERING_OPERATORS[ordering](field_value, bound)


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _contains(container: Any, expected: Any) -> bool:
    if isinstance(container, str):
        if not isinstance(expected, str):
            raise EvalError(f"A string cannot contain {type(expected).__name__}")
        return expected in container

    if isinstance(container, (list, tuple)):
        return any(_strictly_equal(element, expected) for element in container)

    raise EvalError(f"'contains' does not support {type(container).__name__} fields")
