from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import TypeAlias

ScalarValue: TypeAlias = str | int | float | bool | None


class ScalarOp(Enum):
    EQ = "=="
    NE = "!="
    LT = "<"
    LE = "<="
    GT = ">"
    GE = ">="
    CONTAINS = "contains"


class LogicalOp(Enum):
    AND = "and"
    OR = "or"


@dataclass(frozen=True, slots=True)
class ComparisonExpr:
    path: tuple[str, ...]
    op: ScalarOp
    value: ScalarValue


@dataclass(frozen=True, slots=True)
class InExpr:
    path: tuple[str, ...]
    values: tuple[ScalarValue, ...]


@dataclass(frozen=True, slots=True)
class NotExpr:
    operand: Expr


@dataclass(frozen=True, slots=True)
class LogicalExpr:
    op: LogicalOp
    left: Expr
    right: Expr


Expr: TypeAlias = ComparisonExpr | InExpr | NotExpr | LogicalExpr
