"""Structured error types for the query filter DSL."""

from __future__ import annotations


class FilterError(Exception):
    """Base exception for all query filter DSL errors."""

    message: str

    def __init__(self, message: str) -> None:
        self.message = message
        super().__init__(message)


class FilterSyntaxError(FilterError):
    """Raised when a filter expression has a lexical or grammar error."""

    offset: int

    def __init__(self, message: str, offset: int) -> None:
        self.offset = offset
        super().__init__(message)

    def __str__(self) -> str:
        return f"{self.message} (at offset {self.offset})"


class FilterEvaluationError(FilterError):
    """Raised when evaluating a filter encounters invalid operand types."""
