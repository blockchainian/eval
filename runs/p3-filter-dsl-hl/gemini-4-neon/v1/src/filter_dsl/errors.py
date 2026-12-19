from __future__ import annotations


class FilterError(Exception):
    """Base exception for all filter DSL errors."""


class FilterSyntaxError(FilterError):
    """Raised when a filter expression has a lexical or syntax error."""

    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        self.message = message
        self.position = position
        super().__init__(f"{message} at position {position}")


class FilterEvaluationError(FilterError):
    """Raised when a filter expression encounters an invalid runtime operand type."""

    message: str

    def __init__(self, message: str) -> None:
        self.message = message
        super().__init__(message)
