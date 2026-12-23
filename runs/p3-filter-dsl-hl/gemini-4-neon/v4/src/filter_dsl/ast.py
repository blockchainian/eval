"""Immutable AST nodes for parsed query filter expressions."""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import TypeAlias

ScalarValue: TypeAlias = str | int | float | bool | None


class ScalarComparisonOperator(Enum):
    """Comparison operators that take a single scalar literal operand."""

    EQ = "=="
    NE = "!="
    LT = "<"
    LE = "<="
    GT = ">"
    GE = ">="
    CONTAINS = "contains"


@dataclass(frozen=True, slots=True)
class ScalarComparisonNode:
    """Atomic comparison between a dotted field path and a scalar literal."""

    field_path: tuple[str, ...]
    operator: ScalarComparisonOperator
    literal: ScalarValue


@dataclass(frozen=True, slots=True)
class MembershipNode:
    """Membership test checking whether a dotted field path is in a literal list."""

    field_path: tuple[str, ...]
    literals: tuple[ScalarValue, ...]


@dataclass(frozen=True, slots=True)
class NotNode:
    """Logical negation of a filter expression."""

    operand: FilterExpr


@dataclass(frozen=True, slots=True)
class AndNode:
    """Short-circuiting logical conjunction of two filter expressions."""

    left: FilterExpr
    right: FilterExpr


@dataclass(frozen=True, slots=True)
class OrNode:
    """Short-circuiting logical disjunction of two filter expressions."""

    left: FilterExpr
    right: FilterExpr


FilterExpr: TypeAlias = (
    ScalarComparisonNode | MembershipNode | NotNode | AndNode | OrNode
)
