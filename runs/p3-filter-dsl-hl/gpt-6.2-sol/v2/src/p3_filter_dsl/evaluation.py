from collections.abc import Mapping
from operator import ge, gt, le, lt

from .errors import FilterEvaluationError
from .parser import Comparison, Expression, Junction, Negation

_ORDER = {"<": lt, "<=": le, ">": gt, ">=": ge}


def _is_number(value: object) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _equal(left: object, right: object) -> bool:
    if isinstance(left, bool) or isinstance(right, bool) or left is None or right is None:
        return left is right

    if _is_number(left) and _is_number(right):
        return left == right

    return isinstance(left, str) and isinstance(right, str) and left == right


def _compare(comparison: Comparison, record: Mapping[str, object]) -> bool:
    left: object = record
    operator = comparison.operator
    right = comparison.operand

    for key in comparison.path:
        if not isinstance(left, Mapping) or key not in left:
            return operator == "!="

        left = left[key]

    if operator == "==":
        return _equal(left, right)
    if operator == "!=":
        return not _equal(left, right)
    if operator == "in":
        assert isinstance(right, tuple)
        return any(_equal(left, item) for item in right)
    if operator == "contains":
        if isinstance(left, str) and isinstance(right, str):
            return right in left
        if isinstance(left, (list, tuple)):
            return any(_equal(item, right) for item in left)

        raise FilterEvaluationError(
            "'contains' requires a list or tuple field, or two strings"
        )

    if (
        (_is_number(left) and _is_number(right))
        or (isinstance(left, str) and isinstance(right, str))
    ):
        return _ORDER[operator](left, right)

    raise FilterEvaluationError(f"'{operator}' requires two numbers or two strings")


def match(expression: Expression, record: Mapping[str, object]) -> bool:
    pending: list[Negation | Junction] = []

    while True:
        while not isinstance(expression, Comparison):
            pending.append(expression)
            if isinstance(expression, Negation):
                expression = expression.operand
            else:
                expression = expression.left

        result = _compare(expression, record)
        while pending:
            parent = pending.pop()
            if isinstance(parent, Negation):
                result = not result
            elif result == (parent.operator == "and"):
                expression = parent.right
                break
        else:
            return result
