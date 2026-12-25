from __future__ import annotations


class FilterError(Exception):
    """Base exception for all filter DSL errors."""


class LexError(FilterError):
    """Raised when the lexer encounters invalid input."""

    def __init__(self, message: str, position: int) -> None:
        self.message: str = message
        self.position: int = position
        super().__init__(f"{message} at position {position}")


class ParseError(FilterError):
    """Raised when the parser encounters an invalid token sequence."""

    def __init__(self, message: str, position: int) -> None:
        self.message: str = message
        self.position: int = position
        super().__init__(f"{message} at position {position}")


class EvalError(FilterError):
    """Raised when evaluating an expression fails due to invalid operand types."""

    def __init__(self, message: str) -> None:
        self.message: str = message
        super().__init__(message)
