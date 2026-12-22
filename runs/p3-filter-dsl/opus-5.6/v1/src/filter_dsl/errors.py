"""Exceptions raised by the filter DSL."""


class FilterError(Exception):
    """Base exception for all library errors."""


class LexError(FilterError):
    """Raised when the source contains text that is not a valid token."""

    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(message, position)
        self.message = message
        self.position = position

    def __str__(self) -> str:
        return f"{self.message} at position {self.position}"


class ParseError(FilterError):
    """Raised when the token sequence does not match the grammar."""

    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(message, position)
        self.message = message
        self.position = position

    def __str__(self) -> str:
        return f"{self.message} at position {self.position}"


class EvalError(FilterError):
    """Raised when an operator is applied to unsupported value types."""

    message: str

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message
