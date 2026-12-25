"""Exceptions raised while compiling or evaluating a filter."""


class FilterError(Exception):
    """Base class for every error reported by this library."""

    message: str


class FilterSyntaxError(FilterError):
    """The expression is not valid; `position` is a 0-based character offset."""

    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(message, position)
        self.message = message
        self.position = position

    def __str__(self) -> str:
        return f"{self.message} at offset {self.position}"


class FilterEvaluationError(FilterError):
    """A field value has a type that the comparison does not support."""

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message
