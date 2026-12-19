from __future__ import annotations


class FilterError(Exception):
    """Base exception for all filter DSL errors."""


class LexError(FilterError):
    """Raised when the lexer encounters invalid input."""

    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(f"{message} at position {position}")
        self.message = message
        self.position = position


class ParseError(FilterError):
    """Raised when the parser encounters a syntax error."""

    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(f"{message} at position {position}")
        self.message = message
        self.position = position


class EvalError(FilterError):
    """Raised when expression evaluation encounters a type or runtime error."""

    message: str

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message
