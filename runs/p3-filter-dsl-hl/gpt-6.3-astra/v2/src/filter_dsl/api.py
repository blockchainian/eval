from collections.abc import Iterable
from dataclasses import dataclass, field
from typing import TypeVar

from .evaluation import Predicate, Record
from .parser import Parser

_R = TypeVar("_R", bound=Record)


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    expression: str
    _predicate: Predicate = field(init=False, repr=False, compare=False)

    def __post_init__(self) -> None:
        object.__setattr__(self, "_predicate", Parser(self.expression).parse())

    def matches(self, record: Record) -> bool:
        return self._predicate(record)

    def filter(self, records: Iterable[_R]) -> list[_R]:
        return [record for record in records if self.matches(record)]


def compile_filter(expression: str) -> CompiledFilter:
    return CompiledFilter(expression)


def evaluate(expression: str, record: Record) -> bool:
    return compile_filter(expression).matches(record)
