class FilterError(Exception):
    """Base class for all filter errors."""

    message: str

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class FilterSyntaxError(FilterError):
    """Lexical or grammatical error at a 0-based character offset."""

    offset: int

    def __init__(self, message: str, offset: int) -> None:
        super().__init__(message)
        self.offset = offset

    def __str__(self) -> str:
        return f"{self.message} (at offset {self.offset})"


class FilterEvaluationError(FilterError):
    """Invalid runtime operand type."""
