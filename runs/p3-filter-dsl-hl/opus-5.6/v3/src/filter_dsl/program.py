"""The flat, executable form of a boolean filter expression.

Instructions share one boolean result. A flat sequence needs no recursion, so
nesting depth is not bounded by the interpreter's call stack.
"""

from collections.abc import Mapping
from dataclasses import dataclass
from typing import TypeAlias

from .comparisons import Comparison


@dataclass(frozen=True, slots=True)
class Negate:
    """Invert the current result."""


@dataclass(frozen=True, slots=True)
class SkipRightOperand:
    """Continue at `target` when the left operand already decided the result."""

    deciding_result: bool
    target: int


Instruction: TypeAlias = Comparison | Negate | SkipRightOperand
Program: TypeAlias = tuple[Instruction, ...]


def run_program(program: Program, record: Mapping[str, object]) -> bool:
    result = False
    index = 0

    while index < len(program):
        instruction = program[index]
        index += 1

        match instruction:
            case Comparison():
                result = instruction.evaluate(record)
            case Negate():
                result = not result
            case SkipRightOperand(deciding_result, target):
                if result == deciding_result:
                    index = target

    return result
