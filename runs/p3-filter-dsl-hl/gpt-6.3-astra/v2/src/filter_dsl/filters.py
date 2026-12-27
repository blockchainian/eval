from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import TypeVar

from .comparison import Comparison
from .parser import FilterInstruction, FilterJump, FilterParser


Record = TypeVar("Record", bound=Mapping[str, object])


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    _instructions: tuple[FilterInstruction, ...]

    def matches(self, record: Mapping[str, object]) -> bool:
        index = 0
        is_match = False
        while index < len(self._instructions):
            instruction = self._instructions[index]
            index += 1

            if isinstance(instruction, Comparison):
                is_match = instruction.matches(record)
            elif isinstance(instruction, FilterJump):
                if is_match == instruction.jump_if_true:
                    index = instruction.target_index
            else:
                is_match = not is_match

        return is_match

    def filter(self, records: Iterable[Record]) -> list[Record]:
        return [record for record in records if self.matches(record)]


def compile_filter(expression: str) -> CompiledFilter:
    return CompiledFilter(FilterParser(expression).parse_filter())


def evaluate(expression: str, record: Mapping[str, object]) -> bool:
    return compile_filter(expression).matches(record)
