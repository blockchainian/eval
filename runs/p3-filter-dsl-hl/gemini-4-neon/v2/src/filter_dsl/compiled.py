"""Public compile and evaluate entry points for the filter DSL."""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, TypeVar

from .ast_nodes import ExprNode
from .evaluator import evaluate_node
from .parser import parse_expression

RecordT = TypeVar("RecordT", bound=Mapping[str, Any])


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    """Immutable, reusable compiled filter expression."""

    source: str
    _root: ExprNode

    def matches(self, record: Mapping[str, Any]) -> bool:
        """Return True if the record satisfies this filter."""
        return evaluate_node(self._root, record)

    def filter(self, records: Iterable[RecordT]) -> list[RecordT]:
        """Return a list of records from the iterable that satisfy this filter."""
        return [record for record in records if self.matches(record)]


def compile_filter(expression: str) -> CompiledFilter:
    """Parse and compile a filter DSL expression into a reusable CompiledFilter."""
    root = parse_expression(expression)
    return CompiledFilter(source=expression, _root=root)


def evaluate_filter(expression: str, record: Mapping[str, Any]) -> bool:
    """Parse and evaluate a filter DSL expression against a single record."""
    return compile_filter(expression).matches(record)
