from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import TypeAlias

ScalarValue: TypeAlias = str | int | float | bool | None


class ComparisonOp(Enum):
    EQ = "=="
    NE = "!="
    LT = "<"
    LE = "<="
    GT = ">"
    GE = ">="
    CONTAINS = "contains"


@dataclass(frozen=True, slots=True)
class ComparisonExpr:
    path: tuple[str, ...]
    op: ComparisonOp
    value: ScalarValue


@dataclass(frozen=True, slots=True)
class InExpr:
    path: tuple[str, ...]
    values: tuple[ScalarValue, ...]


@dataclass(frozen=True, slots=True)
class NotExpr:
    operand: Expr


@dataclass(frozen=True, slots=True)
class AndExpr:
    left: Expr
    right: Expr


@dataclass(frozen=True, slots=True)
class OrExpr:
    left: Expr
    right: Expr


Expr: TypeAlias = ComparisonExpr | InExpr | NotExpr | AndExpr | OrExpr
