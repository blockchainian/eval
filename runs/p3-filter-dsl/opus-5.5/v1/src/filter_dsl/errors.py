"""Exception hierarchy for the filter DSL."""


class FilterError(Exception):
    """Base class for every error raised by this library."""


class LexError(FilterError):
    """Raised when the source text cannot be tokenized."""

    def __init__(self, message: str, position: int) -> None:
        super().__init__(f"{message} at position {position}")
        self.message: str = message
        self.position: int = position


class ParseError(FilterError):
    """Raised when the token stream does not match the grammar."""

    def __init__(self, message: str, position: int) -> None:
        super().__init__(f"{message} at position {position}")
        self.message: str = message
        self.position: int = position


class EvalError(FilterError):
    """Raised when an expression cannot be evaluated against a record."""

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message: str = message
