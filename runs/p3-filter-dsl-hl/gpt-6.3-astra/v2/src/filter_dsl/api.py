from collections.abc import Iterable
from dataclasses import dataclass
from typing import TypeVar

from .expressions import Expression, Record
from .parser import Parser

_Record = TypeVar("_Record", bound=Record)


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    _expression: Expression

    def matches(self, record: Record) -> bool:
        return self._expression.matches(record)

    def filter(self, records: Iterable[_Record]) -> list[_Record]:
        return [record for record in records if self.matches(record)]


def compile_filter(source: str) -> CompiledFilter:
    return CompiledFilter(Parser(source).parse())


def evaluate(source: str, record: Record) -> bool:
    return compile_filter(source).matches(record)
