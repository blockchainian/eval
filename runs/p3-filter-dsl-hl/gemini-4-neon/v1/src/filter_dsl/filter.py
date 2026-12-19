from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, TypeVar

from filter_dsl.evaluator import evaluate_expr
from filter_dsl.nodes import Expr
from filter_dsl.parser import parse_expression

RecordT = TypeVar("RecordT", bound=Mapping[str, Any])


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    """An immutable, reusable compiled filter expression."""

    expression: str
    _expr: Expr

    def matches(self, record: Mapping[str, Any]) -> bool:
        return evaluate_expr(self._expr, record)

    def filter(self, records: Iterable[RecordT]) -> list[RecordT]:
        return [record for record in records if evaluate_expr(self._expr, record)]


def compile_filter(expression: str) -> CompiledFilter:
    parsed = parse_expression(expression)
    return CompiledFilter(expression=expression, _expr=parsed)


def evaluate(expression: str, record: Mapping[str, Any]) -> bool:
    return compile_filter(expression).matches(record)
