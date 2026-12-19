"""Structured exception hierarchy for the filter DSL."""

from __future__ import annotations


class FilterError(Exception):
    """Base exception for all filter DSL errors."""

    message: str

    def __init__(self, message: str) -> None:
        self.message = message
        super().__init__(message)


class FilterSyntaxError(FilterError):
    """Raised when a filter expression contains a lexical or syntax error."""

    position: int

    def __init__(self, message: str, position: int) -> None:
        self.position = position
        super().__init__(message)

    def __str__(self) -> str:
        return f"{self.message} (at position {self.position})"


class FilterEvaluationError(FilterError):
    """Raised when evaluating a filter encounters invalid runtime operand types."""
