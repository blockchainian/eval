"""Flat instruction sequence that a parsed filter runs as.

Instructions share one boolean result. A condition overwrites it, `Negate`
flips it, and a jump skips the right operand of AND / OR when the left operand
already decides the outcome. For example, `a == 1 AND NOT b == 2` becomes:

    0  a == 1
    1  JumpIfFalse(4)
    2  b == 2
    3  Negate
    4  (end)

Being flat, a program of any nesting depth runs without recursion.
"""

from dataclasses import dataclass
from typing import TypeAlias

from filter_dsl.conditions import Condition, Record


@dataclass(frozen=True, slots=True)
class Negate:
    """Flip the current result."""


@dataclass(frozen=True, slots=True)
class JumpIfFalse:
    """Continue at `target_index` when the current result is False."""

    target_index: int


@dataclass(frozen=True, slots=True)
class JumpIfTrue:
    """Continue at `target_index` when the current result is True."""

    target_index: int


Instruction: TypeAlias = Condition | Negate | JumpIfFalse | JumpIfTrue
Program: TypeAlias = tuple[Instruction, ...]


def run_program(program: Program, record: Record) -> bool:
    result = False
    instruction_index = 0

    while instruction_index < len(program):
        instruction = program[instruction_index]
        instruction_index += 1

        if isinstance(instruction, Negate):
            result = not result
        elif isinstance(instruction, JumpIfFalse):
            if not result:
                instruction_index = instruction.target_index
        elif isinstance(instruction, JumpIfTrue):
            if result:
                instruction_index = instruction.target_index
        else:
            result = instruction.matches(record)

    return result
