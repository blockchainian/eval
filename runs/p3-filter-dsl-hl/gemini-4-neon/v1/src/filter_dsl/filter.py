from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, TypeVar

from filter_dsl.ast import FilterExpression
from filter_dsl.evaluator import evaluate_expression
from filter_dsl.parser import parse_filter

RecordT = TypeVar("RecordT", bound=Mapping[str, Any])


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    """Immutable compiled filter expression reusable across records."""

    source: str
    _expression: FilterExpression

    def matches(self, record: Mapping[str, object]) -> bool:
        """Evaluate this compiled filter against a single mapping record."""
        return evaluate_expression(self._expression, record)

    def filter_records(self, records: Iterable[RecordT]) -> list[RecordT]:
        """Return a list of records from the iterable that match this filter."""
        return [record for record in records if evaluate_expression(self._expression, record)]


def compile_filter(expression: str) -> CompiledFilter:
    """Compile a filter DSL string into a reusable, immutable CompiledFilter."""
    parsed = parse_filter(expression)
    return CompiledFilter(source=expression, _expression=parsed)


def evaluate_filter(expression: str, record: Mapping[str, object]) -> bool:
    """Parse and evaluate a filter DSL string against a single mapping record."""
    return compile_filter(expression).matches(record)
