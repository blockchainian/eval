class FilterError(Exception):
    """Base class for every error raised by the filter DSL."""

    message: str

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class FilterSyntaxError(FilterError):
    """A lexical or grammatical error at a 0-based offset in the filter expression."""

    offset: int

    def __init__(self, message: str, offset: int) -> None:
        super().__init__(message)
        # Exception pickling and copying rebuild the error from args.
        self.args = (message, offset)
        self.offset = offset

    def __str__(self) -> str:
        return f"{self.message} at offset {self.offset}"


class FilterEvaluationError(FilterError):
    """An operator was applied to a field value of an unsupported type."""
