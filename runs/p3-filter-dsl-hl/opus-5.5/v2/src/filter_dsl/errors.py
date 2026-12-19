"""Exception hierarchy raised by the filter DSL."""


class FilterError(Exception):
    """Base class for every error raised by the filter DSL."""

    message: str

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class FilterSyntaxError(FilterError):
    """A lexical or grammatical error at a 0-based offset in the expression."""

    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(message)
        self.position = position

    def __str__(self) -> str:
        return f"{self.message} at position {self.position}"


class FilterEvaluationError(FilterError):
    """An operand of an invalid runtime type met during evaluation."""
