from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from enum import StrEnum
from typing import Any

ScalarLiteral = str | int | float | bool | None
FilterRecord = Mapping[str, Any]


class ComparisonOperator(StrEnum):
    """Supported comparison operators in the filter DSL."""

    EQUAL = "=="
    NOT_EQUAL = "!="
    LESS_THAN = "<"
    LESS_EQUAL = "<="
    GREATER_THAN = ">"
    GREATER_EQUAL = ">="
    IN = "in"
    CONTAINS = "contains"


class LogicalOperator(StrEnum):
    """Supported binary logical operators in the filter DSL."""

    AND = "and"
    OR = "or"


@dataclass(frozen=True, slots=True)
class ComparisonNode:
    """Leaf AST node comparing a dotted field path against a literal or literal list."""

    field_path: tuple[str, ...]
    operator: ComparisonOperator
    literal: ScalarLiteral | tuple[ScalarLiteral, ...]


@dataclass(frozen=True, slots=True)
class NotNode:
    """Unary negation AST node."""

    operand: FilterExpressionNode


@dataclass(frozen=True, slots=True)
class LogicalNode:
    """Binary logical AST node (AND / OR)."""

    operator: LogicalOperator
    left: FilterExpressionNode
    right: FilterExpressionNode


FilterExpressionNode = ComparisonNode | NotNode | LogicalNode
