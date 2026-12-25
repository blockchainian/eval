"""Reusable filters compiled from filter expressions."""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from typing import TypeVar

from .parser import parse_program
from .program import Program, run_program

RecordT = TypeVar("RecordT", bound=Mapping[str, object])


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    """An immutable filter that is parsed once and applied to many records."""

    expression: str
    _program: Program = field(init=False, repr=False, compare=False)

    def __post_init__(self) -> None:
        object.__setattr__(self, "_program", parse_program(self.expression))

    def matches(self, record: Mapping[str, object]) -> bool:
        """Return whether the record satisfies the expression."""
        return run_program(self._program, record)

    def filter(self, records: Iterable[RecordT]) -> list[RecordT]:
        """Return the matching records in their original order."""
        return [record for record in records if self.matches(record)]


def compile_filter(expression: str) -> CompiledFilter:
    """Compile an expression, raising FilterSyntaxError when it is malformed."""
    return CompiledFilter(expression)


def evaluate(expression: str, record: Mapping[str, object]) -> bool:
    """Compile an expression and evaluate it against a single record."""
    return compile_filter(expression).matches(record)
