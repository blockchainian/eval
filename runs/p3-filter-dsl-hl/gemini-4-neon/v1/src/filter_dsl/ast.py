from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import TypeAlias

ScalarValue: TypeAlias = str | int | float | bool | None


class ScalarOperator(Enum):
    """Comparison operators that take a single scalar literal on the right-hand side."""

    EQ = "=="
    NE = "!="
    LT = "<"
    LE = "<="
    GT = ">"
    GE = ">="
    CONTAINS = "contains"


@dataclass(frozen=True, slots=True)
class ScalarComparison:
    """Comparison of a dotted field path against a single scalar literal."""

    field_path: tuple[str, ...]
    operator: ScalarOperator
    literal: ScalarValue


@dataclass(frozen=True, slots=True)
class MembershipComparison:
    """Membership check of a dotted field path against a literal candidate list."""

    field_path: tuple[str, ...]
    candidates: tuple[ScalarValue, ...]


@dataclass(frozen=True, slots=True)
class NotExpression:
    """Logical negation of a child filter expression."""

    operand: FilterExpression


@dataclass(frozen=True, slots=True)
class AndExpression:
    """Short-circuiting logical conjunction of two filter expressions."""

    left: FilterExpression
    right: FilterExpression


@dataclass(frozen=True, slots=True)
class OrExpression:
    """Short-circuiting logical disjunction of two filter expressions."""

    left: FilterExpression
    right: FilterExpression


FilterExpression: TypeAlias = (
    ScalarComparison
    | MembershipComparison
    | NotExpression
    | AndExpression
    | OrExpression
)
