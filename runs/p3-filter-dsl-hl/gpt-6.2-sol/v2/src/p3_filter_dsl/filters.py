from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from typing import TypeVar

from .evaluation import match
from .parser import Expression, parse

_Record = TypeVar("_Record", bound=Mapping[str, object])


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    _expression: Expression = field(repr=False)

    def matches(self, record: Mapping[str, object]) -> bool:
        """Test whether a record satisfies this filter."""
        return match(self._expression, record)

    def filter(self, records: Iterable[_Record]) -> list[_Record]:
        """Collect matching records in input order."""
        return [record for record in records if self.matches(record)]


def compile_filter(expression: str) -> CompiledFilter:
    """Parse a filter expression for reuse across records."""
    return CompiledFilter(parse(expression))


def evaluate(expression: str, record: Mapping[str, object]) -> bool:
    """Parse and evaluate a filter expression against one record."""
    return compile_filter(expression).matches(record)
