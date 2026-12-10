"""Exception hierarchy shared by every stage of the filter DSL."""


class FilterError(Exception):
    """Base class for every error raised by the filter DSL."""

    message: str

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class FilterSyntaxError(FilterError):
    """A lexical or grammatical error at a 0-based offset in the source text."""

    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(message)
        self.position = position

    def __str__(self) -> str:
        return f"{self.message} at position {self.position}"


class FilterEvaluationError(FilterError):
    """An operand had an invalid runtime type during evaluation."""
