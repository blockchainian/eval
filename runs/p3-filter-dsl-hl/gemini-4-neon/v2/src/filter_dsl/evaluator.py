"""AST evaluator and immutable compiled filter for the query filter DSL."""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, Literal, TypeVar

from .errors import FilterEvaluationError
from .parser import (
    ComparisonExpr,
    Expr,
    InExpr,
    LogicalExpr,
    NotExpr,
    ScalarLiteral,
    parse_expression,
)

RecordT = TypeVar("RecordT", bound=Mapping[str, Any])

_MISSING: object = object()


def resolve_field(record: Mapping[str, Any], field_path: tuple[str, ...]) -> Any:
    """Resolve a dotted field path against a mapping record, returning _MISSING if absent."""
    current: Any = record

    for segment in field_path:
        if not isinstance(current, Mapping):
            return _MISSING

        if segment not in current:
            return _MISSING

        current = current[segment]

    return current


def compare_strict_equal(left: Any, right: Any) -> bool:
    """Compare two values with strict bool vs numeric separation."""
    if isinstance(left, bool) != isinstance(right, bool):
        return False

    return bool(left == right)


def compare_ordered(
    operator: Literal["<", "<=", ">", ">="],
    left: Any,
    right: Any,
) -> bool:
    """Compare two values using ordering semantics valid only for two numbers or two strings."""
    left_is_num = isinstance(left, (int, float)) and not isinstance(left, bool)
    right_is_num = isinstance(right, (int, float)) and not isinstance(right, bool)
    both_str = isinstance(left, str) and isinstance(right, str)

    if not ((left_is_num and right_is_num) or both_str):
        raise FilterEvaluationError(
            f"Operator '{operator}' is not supported for types "
            f"{type(left).__name__} and {type(right).__name__}"
        )

    if operator == "<":
        return bool(left < right)

    if operator == "<=":
        return bool(left <= right)

    if operator == ">":
        return bool(left > right)

    return bool(left >= right)


def evaluate_contains(field_value: Any, target: ScalarLiteral) -> bool:
    """Evaluate substring or sequence containment."""
    if isinstance(field_value, str):
        if not isinstance(target, str):
            raise FilterEvaluationError(
                f"Operator 'contains' on str requires a str operand, got {type(target).__name__}"
            )

        return target in field_value

    if isinstance(field_value, (list, tuple)):
        return any(compare_strict_equal(item, target) for item in field_value)

    raise FilterEvaluationError(
        f"Operator 'contains' is not supported for field type {type(field_value).__name__}"
    )


def evaluate_ast(expr: Expr, record: Mapping[str, Any]) -> bool:
    """Evaluate a parsed filter AST node against a mapping record."""
    if isinstance(expr, ComparisonExpr):
        field_value = resolve_field(record, expr.field_path)

        if field_value is _MISSING:
            return expr.operator == "!="

        if expr.operator == "==":
            return compare_strict_equal(field_value, expr.value)

        if expr.operator == "!=":
            return not compare_strict_equal(field_value, expr.value)

        if expr.operator == "CONTAINS":
            return evaluate_contains(field_value, expr.value)

        return compare_ordered(expr.operator, field_value, expr.value)

    if isinstance(expr, InExpr):
        field_value = resolve_field(record, expr.field_path)

        if field_value is _MISSING:
            return False

        return any(compare_strict_equal(field_value, item) for item in expr.values)

    if isinstance(expr, NotExpr):
        return not evaluate_ast(expr.operand, record)

    if isinstance(expr, LogicalExpr):
        if expr.operator == "AND":
            if not evaluate_ast(expr.left, record):
                return False

            return evaluate_ast(expr.right, record)

        if evaluate_ast(expr.left, record):
            return True

        return evaluate_ast(expr.right, record)

    raise FilterEvaluationError(f"Unsupported AST node: {type(expr).__name__}")


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    """Immutable, reusable compiled representation of a filter expression."""

    expression: str
    _ast: Expr

    def match(self, record: Mapping[str, Any]) -> bool:
        """Test whether a single mapping record satisfies this filter."""
        if not isinstance(record, Mapping):
            raise FilterEvaluationError(
                f"Record must be a Mapping, got {type(record).__name__}"
            )

        return evaluate_ast(self._ast, record)

    def filter(self, records: Iterable[RecordT]) -> list[RecordT]:
        """Filter an iterable of mapping records into a list of matching records."""
        matched: list[RecordT] = []

        for record in records:
            if self.match(record):
                matched.append(record)

        return matched


def compile_filter(expression: str) -> CompiledFilter:
    """Compile a filter expression string into a reusable immutable CompiledFilter."""
    ast = parse_expression(expression)
    return CompiledFilter(expression=expression, _ast=ast)


def evaluate_filter(expression: str, record: Mapping[str, Any]) -> bool:
    """Parse and evaluate a filter expression against a single mapping record."""
    if not isinstance(record, Mapping):
        raise FilterEvaluationError(
            f"Record must be a Mapping, got {type(record).__name__}"
        )

    ast = parse_expression(expression)
    return evaluate_ast(ast, record)
