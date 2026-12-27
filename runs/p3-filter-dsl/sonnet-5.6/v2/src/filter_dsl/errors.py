"""Exception hierarchy of the filter DSL."""


class FilterError(Exception):
    """Base exception for all library errors."""


class LexError(FilterError):
    """The source text cannot be split into tokens."""

    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(message, position)
        self.message = message
        self.position = position

    def __str__(self) -> str:
        return f"{self.message} (at position {self.position})"


class ParseError(FilterError):
    """The token stream does not match the filter grammar."""

    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(message, position)
        self.message = message
        self.position = position

    def __str__(self) -> str:
        return f"{self.message} (at position {self.position})"


class EvalError(FilterError):
    """A filter cannot be applied to a record value."""

    message: str

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message
