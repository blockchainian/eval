"""Errors raised by the filter DSL."""


class FilterError(Exception):
    """Base class for every error raised by this library."""


class LexError(FilterError):
    """Raised when the source text cannot be split into tokens."""

    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(message, position)
        self.message = message
        self.position = position

    def __str__(self) -> str:
        return f"{self.message} (at position {self.position})"


class ParseError(FilterError):
    """Raised when the token sequence does not match the filter grammar."""

    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(message, position)
        self.message = message
        self.position = position

    def __str__(self) -> str:
        return f"{self.message} (at position {self.position})"


class EvalError(FilterError):
    """Raised when an operator is applied to an unsupported field value."""

    message: str

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message
