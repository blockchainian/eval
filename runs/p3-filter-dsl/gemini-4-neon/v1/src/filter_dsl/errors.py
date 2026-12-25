"""Exception hierarchy for the query filter DSL."""

from __future__ import annotations


class FilterError(Exception):
    """Base exception for all filter DSL errors."""


class LexError(FilterError):
    """Raised when the lexer encounters invalid input."""

    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        self.message = message
        self.position = position
        super().__init__(f"{message} at position {position}")


class ParseError(FilterError):
    """Raised when the parser encounters a syntax error."""

    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        self.message = message
        self.position = position
        super().__init__(f"{message} at position {position}")


class EvalError(FilterError):
    """Raised when evaluating an expression against a record fails."""

    message: str

    def __init__(self, message: str) -> None:
        self.message = message
        super().__init__(message)
