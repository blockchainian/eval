from __future__ import annotations


class FilterError(Exception):
    """Base exception for all query filter DSL errors."""

    message: str

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class FilterSyntaxError(FilterError):
    """Raised when a filter expression has a lexical or syntax error."""

    offset: int

    def __init__(self, message: str, offset: int) -> None:
        super().__init__(f"{message} (at offset {offset})")
        self.message = message
        self.offset = offset


class FilterEvaluationError(FilterError):
    """Raised when evaluating a filter encounters invalid operand types."""
