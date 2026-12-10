"""Evaluation of syntax trees against mapping records, and the compiled Filter."""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from typing import Any

from .errors import FilterEvaluationError
from .lexer import Scalar
from .parser import And, Comparison, Node, Not, Or, parse

_MISSING = object()


def _resolve(record: Mapping[str, Any], path: tuple[str, ...]) -> Any:
    current: Any = record
    for key in path:
        if not isinstance(current, Mapping) or key not in current:
            return _MISSING
        current = current[key]
    return current


def _equals_strictly(left: Any, right: Any) -> bool:
    if isinstance(left, bool) or isinstance(right, bool):
        return isinstance(left, bool) and isinstance(right, bool) and left == right
    return bool(left == right)


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _compare_order(operator: str, left: Any, right: Scalar) -> bool:
    both_numbers = _is_number(left) and _is_number(right)
    both_strings = isinstance(left, str) and isinstance(right, str)
    if not (both_numbers or both_strings):
        raise FilterEvaluationError(
            f"Cannot apply {operator!r} to {type(left).__name__} and {type(right).__name__}"
        )

    if operator == "<":
        return left < right
    if operator == "<=":
        return left <= right
    if operator == ">":
        return left > right
    return left >= right


def _check_contains(value: Any, operand: Scalar) -> bool:
    if isinstance(value, str):
        if not isinstance(operand, str):
            raise FilterEvaluationError(
                f"'CONTAINS' on a string requires a string operand, not {type(operand).__name__}"
            )
        return operand in value

    if isinstance(value, (list, tuple)):
        return any(_equals_strictly(item, operand) for item in value)

    raise FilterEvaluationError(f"'CONTAINS' is not supported on {type(value).__name__}")


def _evaluate_comparison(node: Comparison, record: Mapping[str, Any]) -> bool:
    value = _resolve(record, node.path)
    if value is _MISSING:
        return node.operator == "!="

    if node.operator == "==":
        return _equals_strictly(value, node.operand)
    if node.operator == "!=":
        return not _equals_strictly(value, node.operand)
    if node.operator == "IN":
        return any(_equals_strictly(value, item) for item in node.operand)
    if node.operator == "CONTAINS":
        return _check_contains(value, node.operand)
    return _compare_order(node.operator, value, node.operand)


def _evaluate_node(node: Node, record: Mapping[str, Any]) -> bool:
    if isinstance(node, Comparison):
        return _evaluate_comparison(node, record)
    if isinstance(node, Not):
        return not _evaluate_node(node.operand, record)
    if isinstance(node, And):
        return _evaluate_node(node.left, record) and _evaluate_node(node.right, record)
    return _evaluate_node(node.left, record) or _evaluate_node(node.right, record)


@dataclass(frozen=True)
class Filter:
    """A filter expression parsed once and reusable against many records."""

    expression: str
    _root: Node = field(init=False, repr=False, compare=False)

    def __post_init__(self) -> None:
        object.__setattr__(self, "_root", parse(self.expression))

    def matches(self, record: Mapping[str, Any]) -> bool:
        """Return whether ``record`` satisfies the filter."""
        return _evaluate_node(self._root, record)

    def filter(self, records: Iterable[Mapping[str, Any]]) -> list[Mapping[str, Any]]:
        """Return the matching records, in their original order."""
        return [record for record in records if self.matches(record)]


def compile_filter(expression: str) -> Filter:
    """Parse ``expression`` once into a reusable Filter."""
    return Filter(expression)


def evaluate(expression: str, record: Mapping[str, Any]) -> bool:
    """Evaluate ``expression`` against ``record``."""
    return compile_filter(expression).matches(record)
