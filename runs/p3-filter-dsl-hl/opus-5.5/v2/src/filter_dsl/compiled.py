"""Parse a filter once and reuse it across records."""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import TypeVar

from filter_dsl.evaluator import evaluate_expression
from filter_dsl.nodes import Expression
from filter_dsl.parser import parse

R = TypeVar("R", bound=Mapping[str, object])


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    """An immutable parsed filter that can test records repeatedly."""

    source: str
    expression: Expression

    def matches(self, record: Mapping[str, object]) -> bool:
        """Return whether `record` satisfies this filter."""
        return evaluate_expression(self.expression, record)

    def filter(self, records: Iterable[R]) -> list[R]:
        """Return the matching records in their original order."""
        return [record for record in records if evaluate_expression(self.expression, record)]


def compile_filter(source: str) -> CompiledFilter:
    """Parse `source` into a reusable filter, raising `FilterSyntaxError` on bad input."""
    return CompiledFilter(source, parse(source))


def evaluate(source: str, record: Mapping[str, object]) -> bool:
    """Parse `source` and test it against a single record."""
    return evaluate_expression(parse(source), record)
