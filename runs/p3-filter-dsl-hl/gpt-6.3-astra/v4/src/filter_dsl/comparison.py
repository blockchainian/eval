import operator
from collections.abc import Mapping
from dataclasses import dataclass

from .errors import FilterEvaluationError
from .types import Scalar


_MISSING = object()
_ORDERING = {
    "<": operator.lt,
    "<=": operator.le,
    ">": operator.gt,
    ">=": operator.ge,
}


@dataclass(frozen=True, slots=True)
class Comparison:
    path: tuple[str, ...]
    operator: str
    operand: Scalar | tuple[Scalar, ...]

    def matches(self, record: Mapping[str, object]) -> bool:
        field: object = record
        for key in self.path:
            if not isinstance(field, Mapping):
                return self.operator == "!="
            field = field.get(key, _MISSING)
            if field is _MISSING:
                return self.operator == "!="

        if self.operator == "IN":
            assert isinstance(self.operand, tuple)
            return any(_strict_equal(field, literal) for literal in self.operand)

        literal = self.operand
        assert not isinstance(literal, tuple)
        if self.operator == "==":
            return _strict_equal(field, literal)
        if self.operator == "!=":
            return not _strict_equal(field, literal)
        if self.operator == "CONTAINS":
            if isinstance(field, str) and isinstance(literal, str):
                return literal in field
            if isinstance(field, (list, tuple)):
                return any(_strict_equal(element, literal) for element in field)
        elif (_is_number(field) and _is_number(literal)) or (
            isinstance(field, str) and isinstance(literal, str)
        ):
            return _ORDERING[self.operator](field, literal)

        raise FilterEvaluationError(
            f"Cannot apply {self.operator} to {type(field).__name__} "
            f"and {type(literal).__name__}"
        )


def _strict_equal(field: object, literal: Scalar) -> bool:
    if literal is None or isinstance(literal, bool):
        return field is literal
    if isinstance(literal, str):
        return isinstance(field, str) and field == literal
    return _is_number(field) and field == literal


def _is_number(operand: object) -> bool:
    return isinstance(operand, (int, float)) and not isinstance(operand, bool)
