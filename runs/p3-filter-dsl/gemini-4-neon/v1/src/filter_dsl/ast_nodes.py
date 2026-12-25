"""Immutable AST node definitions for the query filter DSL."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class FieldRef:
    """Reference to a top-level or nested record field."""

    path: tuple[str, ...]


@dataclass(frozen=True)
class Literal:
    """Scalar literal value."""

    value: str | int | float | bool | None


@dataclass(frozen=True)
class ListLiteral:
    """List of scalar literals used with membership checks."""

    items: tuple[Literal, ...]


@dataclass(frozen=True)
class ComparisonExpr:
    """Comparison between a record field and a literal or list literal."""

    field: FieldRef
    operator: str
    value: Literal | ListLiteral


@dataclass(frozen=True)
class UnaryExpr:
    """Unary boolean expression (NOT)."""

    operator: str
    operand: Expr


@dataclass(frozen=True)
class BinaryExpr:
    """Binary boolean expression (AND / OR)."""

    operator: str
    left: Expr
    right: Expr


Expr = ComparisonExpr | UnaryExpr | BinaryExpr
