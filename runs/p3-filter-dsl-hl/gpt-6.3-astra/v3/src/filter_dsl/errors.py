class FilterError(Exception):
    """Base class for filter compilation and evaluation errors."""

    message: str

    def __init__(self, message: str) -> None:
        self.message = message
        super().__init__(message)


class FilterSyntaxError(FilterError):
    """Invalid expression at a zero-based character offset."""

    position: int
    offset: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(message)
        self.position = self.offset = position

    def __str__(self) -> str:
        return f"{self.message} at offset {self.position}"


class FilterEvaluationError(FilterError):
    """An operand has an invalid type for the requested comparison."""
