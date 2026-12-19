"""Field resolution and the strict comparison rules of the filter DSL."""

import operator
from collections.abc import Callable, Mapping, Sequence
from enum import Enum
from typing import Any, Final, cast

from .errors import FilterEvaluationError
from .lexer import Scalar


class Missing:
    """Marker type for a field path that does not resolve in a record."""

    def __repr__(self) -> str:
        return "MISSING"


MISSING: Final = Missing()


class Operator(Enum):
    EQ = "=="
    NE = "!="
    LT = "<"
    LE = "<="
    GT = ">"
    GE = ">="
    IN = "in"
    CONTAINS = "contains"


Operand = Scalar | tuple[Scalar, ...]


def resolve_field(record: Mapping[str, Any], path: Sequence[str]) -> Any:
    """Follow ``path`` through nested mappings, returning ``MISSING`` when it breaks."""
    value: Any = record
    for key in path:
        if not isinstance(value, Mapping) or key not in value:
            return MISSING
        value = value[key]
    return value


def equals_strictly(left: Any, right: Any) -> bool:
    """Compare like ``==`` except that a ``bool`` only ever equals a ``bool``."""
    if isinstance(left, bool) or isinstance(right, bool):
        return isinstance(left, bool) and isinstance(right, bool) and left == right
    return bool(left == right)


def is_number(value: Any) -> bool:
    return isinstance(value, int | float) and not isinstance(value, bool)


def order(compare: Callable[[Any, Any], bool]) -> Callable[[Any, Operand], bool]:
    def apply(value: Any, operand: Operand) -> bool:
        if (is_number(value) and is_number(operand)) or (
            isinstance(value, str) and isinstance(operand, str)
        ):
            return compare(value, operand)
        raise FilterEvaluationError(
            f"cannot order {type(value).__name__} against {type(operand).__name__}"
        )

    return apply


def contains(value: Any, operand: Operand) -> bool:
    if isinstance(value, str):
        if not isinstance(operand, str):
            raise FilterEvaluationError(
                f"string field cannot contain {type(operand).__name__}"
            )
        return operand in value
    if isinstance(value, list | tuple):
        return any(equals_strictly(item, operand) for item in value)
    raise FilterEvaluationError(f"contains is not supported on {type(value).__name__}")


def is_member(value: Any, operand: Operand) -> bool:
    items = cast(tuple[Scalar, ...], operand)
    return any(equals_strictly(value, item) for item in items)


APPLY: Final[dict[Operator, Callable[[Any, Operand], bool]]] = {
    Operator.EQ: equals_strictly,
    Operator.NE: lambda value, operand: not equals_strictly(value, operand),
    Operator.LT: order(operator.lt),
    Operator.LE: order(operator.le),
    Operator.GT: order(operator.gt),
    Operator.GE: order(operator.ge),
    Operator.IN: is_member,
    Operator.CONTAINS: contains,
}


def compare(op: Operator, value: Any, operand: Operand) -> bool:
    """Apply ``op`` to a resolved field value and a literal operand.

    A missing field never matches, except under ``!=`` where it always does.
    """
    if value is MISSING:
        return op is Operator.NE
    return APPLY[op](value, operand)
