from __future__ import annotations


class FilterError(Exception):
    """Base exception for all filter DSL errors."""

    def __init__(self, message: str) -> None:
        self.message: str = message
        super().__init__(message)


class FilterSyntaxError(FilterError):
    """Raised when a filter expression fails lexical or syntactic analysis."""

    def __init__(self, message: str, offset: int) -> None:
        self.offset: int = offset
        super().__init__(message)

    def __str__(self) -> str:
        return f"{self.message} (offset {self.offset})"


class FilterEvaluationError(FilterError):
    """Raised when a filter expression encounters invalid runtime operand types."""
