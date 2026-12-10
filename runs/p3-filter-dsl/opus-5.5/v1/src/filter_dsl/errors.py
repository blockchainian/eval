"""Exception hierarchy for the filter DSL."""

from __future__ import annotations


class FilterError(Exception):
    """Base exception for all library errors."""


class LexError(FilterError):
    """Raised when the source text cannot be tokenized."""

    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(f"{message} at position {position}")
        self.message = message
        self.position = position


class ParseError(FilterError):
    """Raised when the token stream does not match the grammar."""

    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(f"{message} at position {position}")
        self.message = message
        self.position = position


class EvalError(FilterError):
    """Raised when an expression cannot be evaluated against a record."""

    message: str

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message
