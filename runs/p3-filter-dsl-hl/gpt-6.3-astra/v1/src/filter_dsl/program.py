from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from enum import Enum, auto
from typing import TypeAlias, TypeVar

from .comparison import Comparison


class Unary(Enum):
    NOT = auto()


@dataclass(frozen=True, slots=True)
class JumpIf:
    condition: bool
    target: int


Instruction: TypeAlias = Comparison | JumpIf | Unary
_Record = TypeVar("_Record", bound=Mapping[str, object])


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    """An immutable sequence of comparisons and short-circuit jumps."""

    _instructions: tuple[Instruction, ...]

    def matches(self, record: Mapping[str, object]) -> bool:
        result = False
        index = 0
        while index < len(self._instructions):
            instruction = self._instructions[index]
            if isinstance(instruction, Comparison):
                result = instruction.matches(record)
            elif instruction is Unary.NOT:
                result = not result
            elif isinstance(instruction, JumpIf) and result == instruction.condition:
                index = instruction.target
                continue
            index += 1

        return result

    def filter(self, records: Iterable[_Record]) -> list[_Record]:
        return [record for record in records if self.matches(record)]
