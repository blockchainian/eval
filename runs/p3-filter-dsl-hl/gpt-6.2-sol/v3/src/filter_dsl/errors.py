class FilterError(Exception):
    """Base exception for filter syntax and evaluation errors."""

    message: str

    def __init__(self, message: str) -> None:
        self.message = message
        super().__init__(message)


class FilterSyntaxError(FilterError):
    """A lexical or grammatical error at a character offset."""

    offset: int

    def __init__(self, message: str, offset: int) -> None:
        super().__init__(message)
        self.offset = offset

    def __str__(self) -> str:
        return f"{self.message} at offset {self.offset}"


class FilterEvaluationError(FilterError):
    """An expression used incompatible runtime operand types."""
