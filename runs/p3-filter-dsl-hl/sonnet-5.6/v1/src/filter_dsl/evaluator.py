"""Run compiled programs against records."""

import operator
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass
from typing import Any, TypeVar

from .errors import FilterEvaluationError
from .parser import Comparison, Instruction, Jump, Negate, parse

RecordT = TypeVar("RecordT", bound=Mapping[Any, Any])

_MISSING = object()
_ORDERINGS: dict[str, Callable[[Any, Any], bool]] = {
    "<": operator.lt,
    "<=": operator.le,
    ">": operator.gt,
    ">=": operator.ge,
}


@dataclass(frozen=True, slots=True)
class Filter:
    """An immutable compiled filter. Create it with `compile_filter`."""

    _program: tuple[Instruction, ...]

    def matches(self, record: Mapping[Any, Any]) -> bool:
        result = False
        position = 0

        while position < len(self._program):
            instruction = self._program[position]
            position += 1

            match instruction:
                case Comparison():
                    result = _compare(instruction, record)
                case Negate():
                    result = not result
                case Jump(when=when, target=target):
                    if result == when:
                        position = target

        return result

    def filter(self, records: Iterable[RecordT]) -> list[RecordT]:
        return [record for record in records if self.matches(record)]


def compile_filter(expression: str) -> Filter:
    return Filter(parse(expression))


def evaluate(expression: str, record: Mapping[Any, Any]) -> bool:
    return compile_filter(expression).matches(record)


def _compare(comparison: Comparison, record: Mapping[Any, Any]) -> bool:
    value = _resolve(record, comparison.path)
    name = comparison.operator
    operand: Any = comparison.operand

    if value is _MISSING:
        return name == "!="

    if name == "==":
        return _equals(value, operand)
    if name == "!=":
        return not _equals(value, operand)
    if name == "in":
        return any(_equals(value, element) for element in operand)
    if name == "contains":
        return _contains(value, operand)
    return _order(name, value, operand)


def _resolve(record: Mapping[Any, Any], path: tuple[str, ...]) -> Any:
    value: Any = record
    for key in path:
        if not isinstance(value, Mapping) or key not in value:
            return _MISSING
        value = value[key]
    return value


def _equals(left: Any, right: Any) -> bool:
    """Equality in which booleans never equal numbers."""
    if isinstance(left, bool) != isinstance(right, bool):
        return False
    return bool(left == right)


def _contains(container: Any, element: Any) -> bool:
    if isinstance(container, str):
        if not isinstance(element, str):
            raise FilterEvaluationError(
                f"'contains' on a str needs a str, not {type(element).__name__}"
            )
        return element in container

    if isinstance(container, (list, tuple)):
        return any(_equals(item, element) for item in container)

    raise FilterEvaluationError(
        f"'contains' is not supported on {type(container).__name__}"
    )


def _order(name: str, left: Any, right: Any) -> bool:
    both_numbers = _is_number(left) and _is_number(right)
    both_strings = isinstance(left, str) and isinstance(right, str)

    if not (both_numbers or both_strings):
        raise FilterEvaluationError(
            f"'{name}' cannot order {type(left).__name__} "
            f"and {type(right).__name__}"
        )
    return _ORDERINGS[name](left, right)


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)
