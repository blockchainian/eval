import operator
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass
from typing import Any, TypeVar

from .errors import FilterEvaluationError
from .filter_parser import parse_filter
from .types import (
    ComparisonOperator,
    FilterInstruction,
    MembershipComparison,
    ResultNegation,
    ScalarComparison,
    ScalarLiteral,
    ShortCircuitJump,
)

FilterRecord = TypeVar("FilterRecord", bound=Mapping[str, Any])


def compile_filter(filter_expression: str) -> "CompiledFilter":
    """Parse a filter expression once for reuse, raising FilterSyntaxError when it is invalid."""
    return CompiledFilter(parse_filter(filter_expression))


def evaluate_filter(filter_expression: str, record: Mapping[str, Any]) -> bool:
    """Parse a filter expression and test a single record against it."""
    return compile_filter(filter_expression).matches(record)


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    """An immutable filter, created by compile_filter, that can test any number of records."""

    instructions: tuple[FilterInstruction, ...]

    def matches(self, record: Mapping[str, Any]) -> bool:
        """Test one record, raising FilterEvaluationError on unsupported operand types."""
        is_match = False
        instruction_index = 0

        while instruction_index < len(self.instructions):
            instruction = self.instructions[instruction_index]
            instruction_index += 1

            match instruction:
                case ScalarComparison():
                    is_match = _evaluate_scalar_comparison(instruction, record)
                case MembershipComparison():
                    is_match = _evaluate_membership(instruction, record)
                case ResultNegation():
                    is_match = not is_match
                case ShortCircuitJump():
                    if is_match is instruction.deciding_result:
                        instruction_index = instruction.target_index

        return is_match

    def filter_records(self, records: Iterable[FilterRecord]) -> list[FilterRecord]:
        """Return the matching records in their original order."""
        return [record for record in records if self.matches(record)]


# Distinguishes an absent field from a present None.
_MISSING_FIELD = object()

_ORDERING_FUNCTION_BY_OPERATOR: dict[ComparisonOperator, Callable[[Any, Any], bool]] = {
    ComparisonOperator.LESS_THAN: operator.lt,
    ComparisonOperator.LESS_THAN_OR_EQUAL: operator.le,
    ComparisonOperator.GREATER_THAN: operator.gt,
    ComparisonOperator.GREATER_THAN_OR_EQUAL: operator.ge,
}


def _evaluate_scalar_comparison(comparison: ScalarComparison, record: Mapping[str, Any]) -> bool:
    field_value = _resolve_field(comparison.field_path, record)
    if field_value is _MISSING_FIELD:
        return comparison.operator is ComparisonOperator.NOT_EQUAL

    match comparison.operator:
        case ComparisonOperator.EQUAL:
            return _is_strictly_equal(field_value, comparison.literal)
        case ComparisonOperator.NOT_EQUAL:
            return not _is_strictly_equal(field_value, comparison.literal)
        case ComparisonOperator.CONTAINS:
            return _contains_literal(field_value, comparison.literal)
        case _:
            return _compare_order(field_value, comparison.operator, comparison.literal)


def _evaluate_membership(comparison: MembershipComparison, record: Mapping[str, Any]) -> bool:
    field_value = _resolve_field(comparison.field_path, record)
    if field_value is _MISSING_FIELD:
        return False
    return any(_is_strictly_equal(field_value, literal) for literal in comparison.literals)


def _resolve_field(field_path: tuple[str, ...], record: Mapping[str, Any]) -> Any:
    field_value: Any = record
    for field_name in field_path:
        if not isinstance(field_value, Mapping) or field_name not in field_value:
            return _MISSING_FIELD
        field_value = field_value[field_name]
    return field_value


def _is_strictly_equal(field_value: Any, literal: ScalarLiteral) -> bool:
    if isinstance(field_value, bool) or isinstance(literal, bool):
        return field_value is literal
    return bool(field_value == literal)


def _compare_order(
    field_value: Any, ordering_operator: ComparisonOperator, literal: ScalarLiteral
) -> bool:
    are_both_strings = isinstance(field_value, str) and isinstance(literal, str)
    if not are_both_strings and not (_is_number(field_value) and _is_number(literal)):
        raise FilterEvaluationError(
            f"Operator '{ordering_operator.value}' requires two numbers or two strings, "
            f"got {type(field_value).__name__} and {type(literal).__name__}"
        )
    return _ORDERING_FUNCTION_BY_OPERATOR[ordering_operator](field_value, literal)


def _is_number(operand: Any) -> bool:
    return isinstance(operand, (int, float)) and not isinstance(operand, bool)


def _contains_literal(field_value: Any, literal: ScalarLiteral) -> bool:
    if isinstance(field_value, str):
        if not isinstance(literal, str):
            raise FilterEvaluationError(
                f"Operator 'contains' on a string requires a string literal, "
                f"got {type(literal).__name__}"
            )
        return literal in field_value

    if isinstance(field_value, (list, tuple)):
        return any(_is_strictly_equal(element, literal) for element in field_value)

    raise FilterEvaluationError(
        f"Operator 'contains' requires a string, list, or tuple field, "
        f"got {type(field_value).__name__}"
    )
