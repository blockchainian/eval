"""Public entry points for compiling and evaluating filter expressions."""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from typing import Any, TypeVar

from .parser import parse_expression
from .predicates import Predicate

RecordT = TypeVar("RecordT", bound=Mapping[str, Any])


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    """An immutable filter, parsed once from `expression` and reusable."""

    expression: str
    _predicate: Predicate = field(init=False, repr=False, compare=False)

    def __post_init__(self) -> None:
        object.__setattr__(self, "_predicate", parse_expression(self.expression))

    def matches(self, record: Mapping[str, Any]) -> bool:
        """Return whether the record satisfies the expression."""
        return self._predicate.matches(record)

    def filter(self, records: Iterable[RecordT]) -> list[RecordT]:
        """Return the matching records in their original order."""
        return [record for record in records if self.matches(record)]


def compile_filter(expression: str) -> CompiledFilter:
    """Compile an expression, raising FilterSyntaxError when it is invalid."""
    return CompiledFilter(expression)


def evaluate(expression: str, record: Mapping[str, Any]) -> bool:
    """Compile an expression and test it against one record."""
    return compile_filter(expression).matches(record)
