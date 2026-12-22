"""Compile filter expressions and apply them to records."""

from collections.abc import Iterable
from dataclasses import dataclass, field
from typing import TypeVar

from filter_dsl.conditions import Record
from filter_dsl.parser import parse_filter
from filter_dsl.program import Program, run_program

RecordT = TypeVar("RecordT", bound=Record)


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    """An immutable, reusable filter; create one with `compile_filter`."""

    expression: str
    _program: Program = field(repr=False, compare=False)

    def matches(self, record: Record) -> bool:
        """Return whether `record` satisfies the filter.

        Raises `FilterEvaluationError` if a compared field has an unsupported type.
        """
        return run_program(self._program, record)

    def select_matching(self, records: Iterable[RecordT]) -> list[RecordT]:
        """Return the records that satisfy the filter, in their original order."""
        return [record for record in records if self.matches(record)]


def compile_filter(expression: str) -> CompiledFilter:
    """Compile `expression`, raising `FilterSyntaxError` if it is malformed."""
    return CompiledFilter(expression, parse_filter(expression))


def evaluate_filter(expression: str, record: Record) -> bool:
    """Compile `expression` and test it against a single record."""
    return compile_filter(expression).matches(record)
