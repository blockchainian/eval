"""Immutable AST node definitions for the filter DSL."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal, TypeAlias

Scalar: TypeAlias = str | int | float | bool | None
FieldPath: TypeAlias = tuple[str, ...]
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
BinaryOp: TypeAlias = Literal["AND", "OR"]


@dataclass(frozen=True, slots=True)
class ComparisonNode:
    """Leaf comparison between a dotted field path and a literal operand."""

    path: FieldPath
    operator: ComparisonOp
    value: Scalar | tuple[Scalar, ...]


@dataclass(frozen=True, slots=True)
class NotNode:
    """Unary logical negation."""

    operand: ExprNode


@dataclass(frozen=True, slots=True)
class BinaryNode:
    """Binary logical conjunction or disjunction."""

    operator: BinaryOp
    left: ExprNode
    right: ExprNode


ExprNode: TypeAlias = ComparisonNode | NotNode | BinaryNode
