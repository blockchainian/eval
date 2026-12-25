import operator
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import TypeVar

from .errors import FilterEvaluationError
from .lexer import Scalar
from .parser import Comparison, Instruction, Jump, parse_filter

_Record = TypeVar("_Record", bound=Mapping[str, object])
_MISSING = object()
_ORDERING = {"<": operator.lt, "<=": operator.le, ">": operator.gt, ">=": operator.ge}


def _resolve_field(record: Mapping[str, object], path: tuple[str, ...]) -> object:
    current: object = record
    for key in path:
        if not isinstance(current, Mapping):
            return _MISSING
        current = current.get(key, _MISSING)
        if current is _MISSING:
            return _MISSING
    return current


def _is_number(operand: object) -> bool:
    return isinstance(operand, (int, float)) and not isinstance(operand, bool)


def _equals(field: object, operand: Scalar) -> bool:
    if operand is None or isinstance(operand, bool):
        return field is operand
    if isinstance(operand, str):
        return isinstance(field, str) and bool(field == operand)
    return _is_number(field) and bool(field == operand)


def _contains(field: object, operand: Scalar) -> bool:
    if isinstance(field, str):
        if not isinstance(operand, str):
            raise FilterEvaluationError("String containment requires a string operand")
        return operand in field
    if isinstance(field, (list, tuple)):
        return any(_equals(element, operand) for element in field)
    raise FilterEvaluationError("Containment requires a string, list, or tuple field")


def _compare(record: Mapping[str, object], comparison: Comparison) -> bool:
    field = _resolve_field(record, comparison.path)
    operation = comparison.operator
    operand = comparison.operand
    if field is _MISSING:
        return operation == "!="
    if isinstance(operand, tuple):
        return any(_equals(field, element) for element in operand)
    if operation == "==":
        return _equals(field, operand)
    if operation == "!=":
        return not _equals(field, operand)
    if operation == "contains":
        return _contains(field, operand)
    if (_is_number(field) and _is_number(operand)) or (
        isinstance(field, str) and isinstance(operand, str)
    ):
        return bool(_ORDERING[operation](field, operand))
    raise FilterEvaluationError(
        f"Ordering with {operation!r} requires two numbers or two strings"
    )


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    """An immutable, reusable filter created by compile_filter."""

    _instructions: tuple[Instruction, ...]

    def matches(self, record: Mapping[str, object]) -> bool:
        """Return whether a record satisfies the filter."""
        matched = False
        position = 0
        while position < len(self._instructions):
            instruction = self._instructions[position]
            if isinstance(instruction, Comparison):
                matched = _compare(record, instruction)
            elif isinstance(instruction, Jump):
                if matched is instruction.when:
                    position = instruction.target
                    continue
            else:
                matched = not matched
            position += 1
        return matched

    def filter(self, records: Iterable[_Record]) -> list[_Record]:
        """Return matching records in the order they were provided."""
        return [record for record in records if self.matches(record)]


def compile_filter(expression: str) -> CompiledFilter:
    """Parse a DSL expression into a reusable filter."""
    return CompiledFilter(parse_filter(expression))


def evaluate(expression: str, record: Mapping[str, object]) -> bool:
    """Parse a DSL expression and test it against one record."""
    return compile_filter(expression).matches(record)
