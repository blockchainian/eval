"""Exceptions raised while parsing or evaluating filter expressions."""


class FilterError(Exception):
    """Base class for every error raised by this library."""

    message: str

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class FilterSyntaxError(FilterError):
    """The expression is malformed at a 0-based character offset."""

    offset: int

    def __init__(self, message: str, offset: int) -> None:
        super().__init__(message)
        # Exception.__reduce__ rebuilds from args, so pickling needs both.
        self.args = (message, offset)
        self.offset = offset

    def __str__(self) -> str:
        return f"{self.message} at offset {self.offset}"


class FilterEvaluationError(FilterError):
    """A comparison was applied to a runtime value of an unsupported type."""
