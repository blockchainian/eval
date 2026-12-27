from __future__ import annotations


class FilterError(Exception):
    """Base exception for all filter DSL errors."""


class LexError(FilterError):
    """Raised when lexical analysis encounters invalid input."""

    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(f"{message} at position {position}")
        self.message = message
        self.position = position


class ParseError(FilterError):
    """Raised when parsing encounters invalid syntax."""

    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(f"{message} at position {position}")
        self.message = message
        self.position = position


class EvalError(FilterError):
    """Raised when evaluating a filter expression fails due to invalid types."""

    message: str

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message
