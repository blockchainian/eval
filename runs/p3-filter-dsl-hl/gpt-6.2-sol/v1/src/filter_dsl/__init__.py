"""Compile and evaluate query filters against mapping records."""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from typing import Any, TypeVar

from ._evaluation import matches as _matches
from ._syntax import Expression as _Expression
from ._syntax import Parser as _Parser
from .errors import FilterError, FilterEvaluationError, FilterSyntaxError

__all__ = [
    "CompiledFilter",
    "FilterError",
    "FilterEvaluationError",
    "FilterSyntaxError",
    "compile_filter",
    "evaluate_filter",
]

_Record = TypeVar("_Record", bound=Mapping[Any, object])


@dataclass(frozen=True, slots=True, eq=False)
class CompiledFilter:
    """An immutable filter produced by :func:`compile_filter`."""

    _expression: _Expression = field(repr=False)

    def matches(self, record: Mapping[Any, object]) -> bool:
        """Return whether the record matches this filter."""
        return _matches(self._expression, record)

    def filter(self, records: Iterable[_Record]) -> list[_Record]:
        """Return matching records in their original order."""
        return [record for record in records if self.matches(record)]


def compile_filter(source: str) -> CompiledFilter:
    """Parse a filter for repeated use."""
    return CompiledFilter(_Parser(source).parse())


def evaluate_filter(source: str, record: Mapping[Any, object]) -> bool:
    """Parse a filter and test it against one record."""
    return compile_filter(source).matches(record)
