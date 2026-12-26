"""Flat instruction program that a filter expression compiles to.

Running instructions in a loop, instead of walking a tree recursively, keeps
deeply nested expressions clear of the interpreter's recursion limit.
"""

from collections.abc import Mapping
from dataclasses import dataclass
from typing import TypeAlias

from .comparison import Comparison, MembershipComparison, ScalarComparison


@dataclass(frozen=True, slots=True)
class Negate:
    """Invert the current result."""


@dataclass(frozen=True, slots=True)
class SkipRightOperand:
    """Jump to `target` when the current result already decides an AND or OR."""

    deciding_result: bool
    target: int


Instruction: TypeAlias = Comparison | Negate | SkipRightOperand
Program: TypeAlias =tuple[Instruction, ...]


def run_program(program: Program, record: Mapping[str, object]) -> bool:
    """Run the program; the last result computed is the expression's result."""
    result = False
    position = 0

    while position < len(program):
        instruction = program[position]
        position += 1

        match instruction:
            case ScalarComparison() | MembershipComparison():
                result = instruction.evaluate(record)
            case Negate():
                result = not result
            case SkipRightOperand(deciding_result, target):
                if result == deciding_result:
                    position = target

    return result
