from collections.abc import Iterable
from dataclasses import dataclass
from typing import TypeVar

from .evaluator import Record, matches
from .parser import Expression, Parser

_R = TypeVar("_R", bound=Record)


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    _expression: Expression

    def matches(self, record: Record) -> bool:
        return matches(self._expression, record)

    def filter(self, records: Iterable[_R]) -> list[_R]:
        return [record for record in records if self.matches(record)]


def compile_filter(expression: str) -> CompiledFilter:
    return CompiledFilter(Parser(expression).parse())


def evaluate(expression: str, record: Record) -> bool:
    return compile_filter(expression).matches(record)
