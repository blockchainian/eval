"""Immutable syntax tree of a parsed filter expression."""

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

from .semantics import Operand, Operator, compare, resolve_field


@dataclass(frozen=True, slots=True)
class Comparison:
    path: tuple[str, ...]
    operator: Operator
    operand: Operand

    def evaluate(self, record: Mapping[str, Any]) -> bool:
        return compare(self.operator, resolve_field(record, self.path), self.operand)


@dataclass(frozen=True, slots=True)
class Not:
    operand: "Node"

    def evaluate(self, record: Mapping[str, Any]) -> bool:
        return not self.operand.evaluate(record)


@dataclass(frozen=True, slots=True)
class And:
    left: "Node"
    right: "Node"

    def evaluate(self, record: Mapping[str, Any]) -> bool:
        return self.left.evaluate(record) and self.right.evaluate(record)


@dataclass(frozen=True, slots=True)
class Or:
    left: "Node"
    right: "Node"

    def evaluate(self, record: Mapping[str, Any]) -> bool:
        return self.left.evaluate(record) or self.right.evaluate(record)


Node = Comparison | Not | And | Or
