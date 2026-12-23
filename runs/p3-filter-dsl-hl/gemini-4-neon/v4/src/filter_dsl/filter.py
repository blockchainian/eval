"""Public compile and evaluate entry points for the query filter DSL."""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, TypeVar

from filter_dsl.ast import FilterExpr
from filter_dsl.evaluator import evaluate_expression
from filter_dsl.parser import parse_expression

RecordT = TypeVar("RecordT", bound=Mapping[str, Any])


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    """Immutable, reusable compiled representation of a query filter expression."""

    source: str
    _expr: FilterExpr

    def matches(self, record: Mapping[str, Any]) -> bool:
        """Return whether a single mapping record satisfies this filter."""
        return evaluate_expression(self._expr, record)

    def filter(self, records: Iterable[RecordT]) -> list[RecordT]:
        """Return a list of all records from the iterable that satisfy this filter."""
        return [record for record in records if evaluate_expression(self._expr, record)]


def compile_filter(expression: str) -> CompiledFilter:
    """Compile a filter DSL string into an immutable, reusable CompiledFilter."""
    expr = parse_expression(expression)
    return CompiledFilter(source=expression, _expr=expr)


def evaluate_filter(expression: str, record: Mapping[str, Any]) -> bool:
    """Parse and evaluate a filter DSL string against a single mapping record."""
    expr = parse_expression(expression)
    return evaluate_expression(expr, record)
