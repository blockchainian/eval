class FilterError(Exception):
    """Base exception for filter failures."""


class _SourceError(FilterError):
    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        self.message = message
        self.position = position
        super().__init__(f"{message} at position {position}")


class LexError(_SourceError):
    """The source contains an invalid token."""


class ParseError(_SourceError):
    """The tokens do not form a complete expression."""


class EvalError(FilterError):
    message: str

    def __init__(self, message: str) -> None:
        self.message = message
        super().__init__(message)
