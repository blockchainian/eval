from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, TypeVar

from filter_dsl.ast_nodes import Expr
from filter_dsl.evaluator import evaluate_expr
from filter_dsl.parser import parse_filter

RecordT = TypeVar("RecordT", bound=Mapping[str, Any])


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    """Immutable compiled filter expression for repeated evaluation."""

    source: str
    ast: Expr

    def match(self, record: Mapping[str, Any]) -> bool:
        """Return whether a single record satisfies this filter."""
        return evaluate_expr(self.ast, record)

    def filter(self, records: Iterable[RecordT]) -> list[RecordT]:
        """Return all records from an iterable that satisfy this filter."""
        return [record for record in records if evaluate_expr(self.ast, record)]


def compile_filter(expression: str) -> CompiledFilter:
    """Parse a filter expression string into a reusable CompiledFilter."""
    ast = parse_filter(expression)

    return CompiledFilter(source=expression, ast=ast)


def evaluate_filter(expression: str, record: Mapping[str, Any]) -> bool:
    """Parse and immediately evaluate a filter expression against one record."""
    ast = parse_filter(expression)

    return evaluate_expr(ast, record)
