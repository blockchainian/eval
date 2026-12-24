"""Exceptions raised while compiling or evaluating filters."""


class FilterError(Exception):
    """Base class of all filter errors."""

    message: str

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class FilterSyntaxError(FilterError):
    """A lexical or grammatical error at a 0-based offset of the expression."""

    offset: int

    def __init__(self, message: str, offset: int) -> None:
        super().__init__(message)
        self.offset = offset

    def __str__(self) -> str:
        return f"{self.message} (at offset {self.offset})"


class FilterEvaluationError(FilterError):
    """A runtime operand has a type the operator does not accept."""
