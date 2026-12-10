"""Errors raised by the filter DSL."""


class FilterError(Exception):
    """Base class for filter errors."""

    message: str

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class FilterSyntaxError(FilterError):
    """Invalid filter text at a zero-based character offset."""

    offset: int

    def __init__(self, message: str, offset: int) -> None:
        super().__init__(message)
        self.offset = offset


class FilterEvaluationError(FilterError):
    """Invalid operands for an evaluated comparison."""
