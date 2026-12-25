"""Reusable filters compiled from expressions."""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from typing import TypeVar

from .parser import parse_filter
from .program import Program, run_program

RecordT = TypeVar("RecordT", bound=Mapping[str, object])


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    """An immutable filter; create one with `compile_filter`."""

    expression: str
    _program: Program = field(repr=False, compare=False)

    def matches(self, record: Mapping[str, object]) -> bool:
        """Raise `FilterEvaluationError` if a field has an unsupported type."""
        return run_program(self._program, record)

    def filter_records(self, records: Iterable[RecordT]) -> list[RecordT]:
        """Return the matching records in their original order."""
        return [record for record in records if self.matches(record)]


def compile_filter(expression: str) -> CompiledFilter:
    """Raise `FilterSyntaxError` if the expression is not valid."""
    return CompiledFilter(expression, parse_filter(expression))


def evaluate_filter(expression: str, record: Mapping[str, object]) -> bool:
    """Compile the expression and test one record against it."""
    return compile_filter(expression).matches(record)
