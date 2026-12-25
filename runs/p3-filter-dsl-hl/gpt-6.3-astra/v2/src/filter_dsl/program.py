from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Literal, TypeVar

from .comparison import Comparison


@dataclass(frozen=True, slots=True)
class JumpIf:
    result: bool
    target: int


Instruction = Comparison | JumpIf | Literal["NOT"]
Record = TypeVar("Record", bound=Mapping[str, object])


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    _instructions: tuple[Instruction, ...]

    def matches(self, record: Mapping[str, object]) -> bool:
        position = 0
        result = False
        while position < len(self._instructions):
            instruction = self._instructions[position]
            if isinstance(instruction, Comparison):
                result = instruction.matches(record)
            elif isinstance(instruction, JumpIf):
                if result == instruction.result:
                    position = instruction.target
                    continue
            else:
                result = not result
            position += 1
        return result

    def filter(self, records: Iterable[Record]) -> list[Record]:
        return [record for record in records if self.matches(record)]
