"""Immutable syntax tree produced by the parser and walked by the evaluator."""

from dataclasses import dataclass
from enum import Enum

Scalar = str | int | float | bool | None


class Operator(Enum):
    """Comparison operators, valued by their canonical DSL spelling."""

    EQ = "=="
    NE = "!="
    LT = "<"
    LE = "<="
    GT = ">"
    GE = ">="
    IN = "in"
    CONTAINS = "contains"


@dataclass(frozen=True, slots=True)
class Comparison:
    """`path operator operand`.

    `operand` is a tuple of scalars for `Operator.IN` and a single scalar for
    every other operator.
    """

    path: tuple[str, ...]
    operator: Operator
    operand: Scalar | tuple[Scalar, ...]


@dataclass(frozen=True, slots=True)
class Not:
    operand: "Expression"


@dataclass(frozen=True, slots=True)
class And:
    left: "Expression"
    right: "Expression"


@dataclass(frozen=True, slots=True)
class Or:
    left: "Expression"
    right: "Expression"


Expression = Comparison | Not | And | Or
