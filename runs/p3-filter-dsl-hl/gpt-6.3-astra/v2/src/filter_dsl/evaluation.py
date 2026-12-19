import operator
from collections.abc import Callable, Mapping
from dataclasses import dataclass

from .errors import FilterEvaluationError
from .lexer import Scalar

Record = Mapping[str, object]
Predicate = Callable[[Record], bool]
ORDERING = {"<": operator.lt, "<=": operator.le, ">": operator.gt, ">=": operator.ge}


def _equal(left: object, right: Scalar) -> bool:
    if isinstance(left, bool) != isinstance(right, bool):
        return False
    return left == right


def _numeric(value: object) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _contains(value: object, literal: Scalar) -> bool:
    if isinstance(value, str) and isinstance(literal, str):
        return literal in value
    if isinstance(value, (list, tuple)):
        return any(_equal(item, literal) for item in value)

    raise FilterEvaluationError(
        f"Cannot apply contains to {type(value).__name__} and {type(literal).__name__}"
    )


@dataclass(frozen=True, slots=True)
class Comparison:
    path: tuple[str, ...]
    op: str
    operand: Scalar | tuple[Scalar, ...]

    def __call__(self, record: Record) -> bool:
        value: object = record
        for key in self.path:
            if not isinstance(value, Mapping) or key not in value:
                return self.op == "!="
            value = value[key]

        right = self.operand
        if isinstance(right, tuple):
            return any(_equal(value, item) for item in right)
        if self.op == "==":
            return _equal(value, right)
        if self.op == "!=":
            return not _equal(value, right)
        if self.op == "contains":
            return _contains(value, right)

        if (_numeric(value) and _numeric(right)) or (
            isinstance(value, str) and isinstance(right, str)
        ):
            return ORDERING[self.op](value, right)

        raise FilterEvaluationError(
            f"Cannot compare {type(value).__name__} and {type(right).__name__} with {self.op}"
        )
