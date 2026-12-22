"""Structured exception hierarchy for the query filter DSL."""

from __future__ import annotations


class FilterError(Exception):
    """Base exception for all query filter DSL errors."""


class FilterSyntaxError(FilterError):
    """Raised when a filter expression contains a lexical or syntax error."""

    message: str
    offset: int

    def __init__(self, message: str, offset: int) -> None:
        self.message = message
        self.offset = offset
        super().__init__(f"{message} at offset {offset}")


class FilterEvaluationError(FilterError):
    """Raised when evaluating a filter expression encounters invalid operand types."""

    message: str

    def __init__(self, message: str) -> None:
        self.message = message
        super().__init__(message)
