"""Public compiled filter interface and top-level evaluation helpers."""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, TypeVar

from .ast_nodes import FilterExpr
from .evaluator import evaluate_ast
from .parser import parse_expression

RecordT = TypeVar("RecordT", bound=Mapping[str, Any])


@dataclass(frozen=True, slots=True, repr=False, eq=False)
class CompiledFilter:
    """Immutable, reusable compiled representation of a filter DSL expression."""

    source: str
    _root: FilterExpr

    def matches(self, record: Mapping[str, Any]) -> bool:
        """Return True if the record satisfies this compiled filter."""
        return evaluate_ast(self._root, record)

    def filter_records(self, records: Iterable[RecordT]) -> list[RecordT]:
        """Return a list of records from the iterable that satisfy this filter."""
        return [record for record in records if evaluate_ast(self._root, record)]

    def __repr__(self) -> str:
        return f"CompiledFilter({self.source!r})"


def compile_filter(expression: str) -> CompiledFilter:
    """Compile a filter DSL expression once into a reusable CompiledFilter."""
    root = parse_expression(expression)
    return CompiledFilter(source=expression, _root=root)


def evaluate_filter(expression: str, record: Mapping[str, Any]) -> bool:
    """Parse and evaluate a filter DSL expression against a single record."""
    return compile_filter(expression).matches(record)
