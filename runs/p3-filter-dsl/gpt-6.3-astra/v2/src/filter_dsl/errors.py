class FilterError(Exception):
    """Base exception for filter errors."""


class _SourceError(FilterError):
    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        self.message = message
        self.position = position
        super().__init__(f"{message} at position {position}")


class LexError(_SourceError):
    """Invalid character or malformed token."""


class ParseError(_SourceError):
    """Unexpected token in a filter expression."""


class EvalError(FilterError):
    message: str

    def __init__(self, message: str) -> None:
        self.message = message
        super().__init__(message)
