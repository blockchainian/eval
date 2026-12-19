"""Public entry points: compiled reusable filters and one-shot evaluation."""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import TypeVar

from .evaluator import evaluate_expression
from .nodes import Expression
from .parser import parse

RecordT = TypeVar("RecordT", bound=Mapping[str, object])


@dataclass(frozen=True, slots=True)
class Filter:
    """An immutable, parsed filter that can be applied to many records."""

    source: str
    expression: Expression

    def matches(self, record: Mapping[str, object]) -> bool:
        """Return whether the record satisfies the filter."""
        return evaluate_expression(self.expression, record)

    def filter(self, records: Iterable[RecordT]) -> list[RecordT]:
        """Return the records that satisfy the filter, in input order."""
        return [record for record in records if self.matches(record)]


def compile_filter(source: str) -> Filter:
    """Parse source text once into a reusable Filter."""
    return Filter(source, parse(source))


def evaluate(source: str, record: Mapping[str, object]) -> bool:
    """Parse source text and evaluate it against a single record."""
    return compile_filter(source).matches(record)
