from dataclasses import dataclass
from enum import Enum

ScalarLiteral = str | int | float | bool | None


class ComparisonOperator(Enum):
    EQUAL = "=="
    NOT_EQUAL = "!="
    LESS_THAN = "<"
    LESS_THAN_OR_EQUAL = "<="
    GREATER_THAN = ">"
    GREATER_THAN_OR_EQUAL = ">="
    IN = "in"
    CONTAINS = "contains"


@dataclass(frozen=True, slots=True)
class ScalarComparison:
    """Set the current result by comparing a field with one scalar literal."""

    field_path: tuple[str, ...]
    operator: ComparisonOperator
    literal: ScalarLiteral


@dataclass(frozen=True, slots=True)
class MembershipComparison:
    """Set the current result to whether a field equals any listed literal."""

    field_path: tuple[str, ...]
    literals: tuple[ScalarLiteral, ...]


@dataclass(frozen=True, slots=True)
class ResultNegation:
    """Negate the current result."""


@dataclass(frozen=True, slots=True)
class ShortCircuitJump:
    """Skip to the target instruction when the current result already decides an AND or OR."""

    deciding_result: bool
    target_index: int


FilterInstruction = ScalarComparison | MembershipComparison | ResultNegation | ShortCircuitJump
