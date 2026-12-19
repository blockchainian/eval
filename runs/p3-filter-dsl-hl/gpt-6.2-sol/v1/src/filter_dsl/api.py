"""Compile and run filters against mapping records."""

from collections.abc import Iterable
from dataclasses import dataclass
from typing import TypeVar

from .evaluator import Record, evaluate_expression
from .parser import Expression, parse

_RecordT = TypeVar("_RecordT", bound=Record)


@dataclass(frozen=True, slots=True, eq=False)
class CompiledFilter:
    """An immutable filter that can be reused across records."""

    _expression: Expression

    def matches(self, record: Record) -> bool:
        """Return whether the record satisfies this filter."""
        return evaluate_expression(self._expression, record)

    def filter(self, records: Iterable[_RecordT]) -> list[_RecordT]:
        """Return the matching records in their original order."""
        return [record for record in records if self.matches(record)]


def compile_filter(expression: str) -> CompiledFilter:
    """Parse a DSL expression for repeated use."""
    return CompiledFilter(parse(expression))


def evaluate(expression: str, record: Record) -> bool:
    """Evaluate a DSL expression against one mapping record."""
    return compile_filter(expression).matches(record)
