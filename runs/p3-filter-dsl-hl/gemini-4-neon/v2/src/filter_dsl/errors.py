from __future__ import annotations


class FilterError(Exception):
    """Base exception for all query filter DSL errors."""

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message: str = message


class FilterSyntaxError(FilterError):
    """Raised when a filter expression has a lexical or syntax error."""

    def __init__(self, message: str, offset: int) -> None:
        super().__init__(message)
        self.offset: int = offset

    def __str__(self) -> str:
        return f"{self.message} (at offset {self.offset})"


class FilterEvaluationError(FilterError):
    """Raised when evaluating a filter expression encounters invalid operand types."""
