import operator
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import TypeVar

from .errors import FilterEvaluationError
from .parser import Comparison, Instruction, Jump, Negation, parse_filter

RecordT = TypeVar("RecordT", bound=Mapping[str, object])

_MISSING_FIELD = object()
_ORDERING_BY_OPERATOR = {
    "<": operator.lt,
    "<=": operator.le,
    ">": operator.gt,
    ">=": operator.ge,
}


@dataclass(frozen=True)
class CompiledFilter:
    """Immutable, reusable filter; build it with compile_filter."""

    _program: tuple[Instruction, ...]

    def matches(self, record: Mapping[str, object]) -> bool:
        result = False
        position = 0
        while position < len(self._program):
            instruction = self._program[position]
            position += 1
            match instruction:
                case Comparison():
                    result = _evaluate_comparison(instruction, record)
                case Negation():
                    result = not result
                case Jump(condition=condition, target=target) if result == condition:
                    position = target
        return result

    def filter(self, records: Iterable[RecordT]) -> list[RecordT]:
        return [record for record in records if self.matches(record)]


def compile_filter(expression: str) -> CompiledFilter:
    return CompiledFilter(parse_filter(expression))


def evaluate(expression: str, record: Mapping[str, object]) -> bool:
    return compile_filter(expression).matches(record)


def _evaluate_comparison(comparison: Comparison, record: Mapping[str, object]) -> bool:
    field_value: object = record
    for key in comparison.path:
        if not isinstance(field_value, Mapping) or key not in field_value:
            field_value = _MISSING_FIELD
            break
        field_value = field_value[key]

    # A missing field satisfies only "!="
    if field_value is _MISSING_FIELD:
        return comparison.operator == "!="

    literal = comparison.literal
    match comparison.operator:
        case "==":
            return _is_strictly_equal(field_value, literal)
        case "!=":
            return not _is_strictly_equal(field_value, literal)
        case "in":
            return any(_is_strictly_equal(field_value, candidate) for candidate in literal)
        case "contains":
            return _contains_literal(field_value, literal)
        case ordering_operator:
            return _compare_order(field_value, ordering_operator, literal)


def _is_strictly_equal(left: object, right: object) -> bool:
    if isinstance(left, bool) != isinstance(right, bool):
        return False
    return bool(left == right)


def _contains_literal(container: object, literal: object) -> bool:
    if isinstance(container, str):
        if not isinstance(literal, str):
            raise FilterEvaluationError(
                f"'contains' on a string requires a string, not {type(literal).__name__}"
            )
        return literal in container

    if isinstance(container, (list, tuple)):
        return any(_is_strictly_equal(element, literal) for element in container)

    raise FilterEvaluationError(f"'contains' is not supported on {type(container).__name__}")


def _compare_order(field_value: object, ordering_operator: str, literal: object) -> bool:
    are_numbers = _is_number(field_value) and _is_number(literal)
    are_strings = isinstance(field_value, str) and isinstance(literal, str)
    if not are_numbers and not are_strings:
        raise FilterEvaluationError(
            f"'{ordering_operator}' is not supported between "
            f"{type(field_value).__name__} and {type(literal).__name__}"
        )
    return _ORDERING_BY_OPERATOR[ordering_operator](field_value, literal)


def _is_number(operand: object) -> bool:
    return isinstance(operand, (int, float)) and not isinstance(operand, bool)
