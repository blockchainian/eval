from __future__ import annotations

from dataclasses import dataclass
from typing import Literal, TypeAlias

ScalarValue: TypeAlias = str | int | float | bool | None

ComparisonOp: TypeAlias = Literal[
    "==",
    "!=",
    "<",
    "<=",
    ">",
    ">=",
    "in",
    "contains",
]


@dataclass(frozen=True, slots=True)
class ComparisonExpr:
    """Atomic comparison between a dotted field path and a literal value or list."""

    path: tuple[str, ...]
    op: ComparisonOp
    value: ScalarValue | tuple[ScalarValue, ...]


@dataclass(frozen=True, slots=True)
class NotExpr:
    """Unary logical negation."""

    operand: Expr


@dataclass(frozen=True, slots=True)
class AndExpr:
    """Left-associative short-circuiting logical conjunction."""

    left: Expr
    right: Expr


@dataclass(frozen=True, slots=True)
class OrExpr:
    """Left-associative short-circuiting logical disjunction."""

    left: Expr
    right: Expr


Expr: TypeAlias = ComparisonExpr | NotExpr | AndExpr | OrExpr
