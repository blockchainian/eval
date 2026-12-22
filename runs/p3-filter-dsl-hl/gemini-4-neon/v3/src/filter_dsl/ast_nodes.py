"""Immutable AST node definitions for parsed query filter expressions."""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum

ScalarLiteral = str | int | float | bool | None


class ScalarComparisonOperator(Enum):
    """Supported scalar comparison operators."""

    EQ = "=="
    NE = "!="
    LT = "<"
    LE = "<="
    GT = ">"
    GE = ">="
    CONTAINS = "contains"


class LogicalOperator(Enum):
    """Supported binary boolean operators."""

    AND = "and"
    OR = "or"


@dataclass(frozen=True, slots=True)
class FieldPath:
    """Dot-separated sequence of identifier segments."""

    segments: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class ScalarComparisonExpr:
    """Atomic comparison between a field path and a single scalar literal."""

    field: FieldPath
    operator: ScalarComparisonOperator
    right: ScalarLiteral


@dataclass(frozen=True, slots=True)
class InComparisonExpr:
    """Membership comparison between a field path and a list of scalar literals."""

    field: FieldPath
    candidates: tuple[ScalarLiteral, ...]


@dataclass(frozen=True, slots=True, eq=False, repr=False)
class NotExpr:
    """Unary boolean negation."""

    operand: FilterExpr


@dataclass(frozen=True, slots=True, eq=False, repr=False)
class LogicalExpr:
    """Binary boolean conjunction or disjunction."""

    operator: LogicalOperator
    left: FilterExpr
    right: FilterExpr


FilterExpr = ScalarComparisonExpr | InComparisonExpr | NotExpr | LogicalExpr
