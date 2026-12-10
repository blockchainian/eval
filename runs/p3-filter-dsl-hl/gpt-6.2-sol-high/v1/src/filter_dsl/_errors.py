class FilterError(Exception):
    """Base class for errors raised by the filter DSL."""

    message: str

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class FilterSyntaxError(FilterError):
    """An invalid expression at a zero-based character offset."""

    offset: int

    def __init__(self, message: str, offset: int) -> None:
        super().__init__(message)
        self.offset = offset

    def __str__(self) -> str:
        return f"{self.message} at offset {self.offset}"


class FilterEvaluationError(FilterError):
    """An operator received a value of an unsupported type."""
