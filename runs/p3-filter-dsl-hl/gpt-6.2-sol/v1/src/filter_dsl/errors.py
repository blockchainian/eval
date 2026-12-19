"""Errors reported by the filter DSL."""


class FilterError(Exception):
    """Base class for filter errors."""

    message: str

    def __init__(self, message: str) -> None:
        self.message = message
        super().__init__(message)


class FilterSyntaxError(FilterError):
    """Invalid syntax at a zero-based character offset."""

    offset: int

    def __init__(self, message: str, offset: int) -> None:
        self.offset = offset
        super().__init__(message)

    @property
    def position(self) -> int:
        return self.offset

    def __str__(self) -> str:
        return f"{self.message} at offset {self.offset}"


class FilterEvaluationError(FilterError):
    """An operator received an invalid runtime operand."""
