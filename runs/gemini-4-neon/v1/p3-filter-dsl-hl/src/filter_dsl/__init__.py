from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, TypeVar

from .ast import Expr
from .errors import FilterError, FilterEvalError, FilterSyntaxError
from .evaluator import evaluate_expr
from .parser import parse

RecordT = TypeVar("RecordT", bound=Mapping[str, Any])


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    """Immutable, reusable compiled filter expression."""

    expression: str
    _ast: Expr

    def matches(self, record: Mapping[str, Any]) -> bool:
        """Evaluate this filter against a single mapping record."""
        return evaluate_expr(self._ast, record)

    def filter(self, records: Iterable[RecordT]) -> list[RecordT]:
        """Return a list of records from the iterable that match this filter."""
        return [record for record in records if evaluate_expr(self._ast, record)]


def compile_filter(expression: str) -> CompiledFilter:
    """Compile a filter DSL expression into a reusable CompiledFilter."""
    return CompiledFilter(expression=expression, _ast=parse(expression))


def evaluate(expression: str, record: Mapping[str, Any]) -> bool:
    """Parse and evaluate a filter DSL expression against a single mapping record."""
    return evaluate_expr(parse(expression), record)


__all__ = [
    "CompiledFilter",
    "FilterError",
    "FilterEvalError",
    "FilterSyntaxError",
    "compile_filter",
    "evaluate",
]
