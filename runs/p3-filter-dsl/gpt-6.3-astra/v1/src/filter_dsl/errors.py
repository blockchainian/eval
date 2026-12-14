class FilterError(Exception):
    """Base class for filter errors."""


class _SourceError(FilterError):
    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(f"{message} at position {position}")
        self.message = message
        self.position = position


class LexError(_SourceError):
    """Invalid character or malformed token."""


class ParseError(_SourceError):
    """Unexpected token in a filter expression."""


class EvalError(FilterError):
    message: str

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message
