"""Immutable AST nodes produced by the parser."""

from __future__ import annotations

from dataclasses import dataclass
from typing import TypeAlias


@dataclass(frozen=True)
class FieldRef:
    path: tuple[str, ...]


@dataclass(frozen=True)
class Literal:
    value: str | int | float | bool | None


@dataclass(frozen=True)
class ListLiteral:
    items: tuple[Literal, ...]


@dataclass(frozen=True)
class ComparisonExpr:
    field: FieldRef
    operator: str
    value: Literal | ListLiteral


@dataclass(frozen=True)
class UnaryExpr:
    operator: str
    operand: Expr


@dataclass(frozen=True)
class BinaryExpr:
    operator: str
    left: Expr
    right: Expr


Expr: TypeAlias = ComparisonExpr | UnaryExpr | BinaryExpr
