"""Exceptions raised by the filter DSL."""


class FilterError(Exception):
    """Base class for every error raised by this library."""


class LexError(FilterError):
    """The source contains text that is not a valid token."""

    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(message, position)
        self.message = message
        self.position = position

    def __str__(self) -> str:
        return f"{self.message} at position {self.position}"


class ParseError(FilterError):
    """The tokens do not form a valid filter expression."""

    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(message, position)
        self.message = message
        self.position = position

    def __str__(self) -> str:
        return f"{self.message} at position {self.position}"


class EvalError(FilterError):
    """A record's value has a type the filter's operator does not support."""

    message: str

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message
