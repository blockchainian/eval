"""Compile and reuse record filters."""

from collections.abc import Iterable
from dataclasses import dataclass, field
from typing import TypeVar

from ._evaluation import _Record, _evaluate
from ._parser import _Expression, _Parser

_RecordT = TypeVar("_RecordT", bound=_Record)


@dataclass(frozen=True, slots=True, eq=False)
class CompiledFilter:
    """An immutable filter produced by compile_filter."""

    _expression: _Expression = field(repr=False)

    def matches(self, record: _Record) -> bool:
        """Return whether the record matches the filter."""
        return _evaluate(self._expression, record)

    def filter(self, records: Iterable[_RecordT]) -> list[_RecordT]:
        """Return matching records in their original order."""
        return [record for record in records if self.matches(record)]


def compile_filter(expression: str) -> CompiledFilter:
    """Parse an expression for repeated evaluation."""
    return CompiledFilter(_Parser(expression)._parse())


def evaluate(expression: str, record: _Record) -> bool:
    """Parse and evaluate an expression against one record."""
    return compile_filter(expression).matches(record)
