"""Exceptions raised while compiling and evaluating filters."""


class FilterError(Exception):
    """Base class for every error reported by this library."""

    message: str

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class FilterSyntaxError(FilterError):
    """The filter expression is malformed.

    `offset` is the 0-based character offset of the error, equal to the input
    length when the error occurs at the end of the input.
    """

    offset: int

    def __init__(self, message: str, offset: int) -> None:
        super().__init__(message)
        # Exceptions are rebuilt from `args` when copied or unpickled.
        self.args = (message, offset)
        self.offset = offset

    def __str__(self) -> str:
        return f"{self.message} at offset {self.offset}"


class FilterEvaluationError(FilterError):
    """A field value has a type that the comparison does not support."""
