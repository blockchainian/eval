from __future__ import annotations


class FilterError(Exception):
    """Base exception for all filter DSL errors."""

    message: str

    def __init__(self, message: str) -> None:
        self.message = message
        super().__init__(message)


class FilterSyntaxError(FilterError):
    """Raised when a filter expression has a lexical or syntax error."""

    position: int

    def __init__(self, message: str, position: int) -> None:
        self.position = position
        self.message = message
        Exception.__init__(self, f"{message} (at position {position})")


class FilterEvalError(FilterError):
    """Raised when evaluating a filter encounters invalid runtime operand types."""
