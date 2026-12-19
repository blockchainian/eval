"""Public entry points: compiled filters and one-shot evaluation."""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from typing import Any, TypeVar

from .nodes import Node
from .parser import parse

RecordT = TypeVar("RecordT", bound=Mapping[str, Any])


@dataclass(frozen=True, slots=True)
class Filter:
    """An immutable filter expression parsed once and reusable across records."""

    expression: str
    tree: Node = field(repr=False, compare=False)

    def match(self, record: Mapping[str, Any]) -> bool:
        """Return whether ``record`` satisfies the filter."""
        return self.tree.evaluate(record)

    def filter(self, records: Iterable[RecordT]) -> list[RecordT]:
        """Return the records that satisfy the filter, in their original order."""
        return [record for record in records if self.tree.evaluate(record)]


def compile_filter(expression: str) -> Filter:
    """Parse ``expression`` into a reusable ``Filter``."""
    return Filter(expression, parse(expression))


def evaluate(expression: str, record: Mapping[str, Any]) -> bool:
    """Parse ``expression`` and test it against a single ``record``."""
    return compile_filter(expression).match(record)
