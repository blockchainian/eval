class FilterError(Exception):
    """Base exception for filter DSL errors."""


class LexError(FilterError):
    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(message)
        self.message = message
        self.position = position


class ParseError(FilterError):
    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(message)
        self.message = message
        self.position = position


class EvalError(FilterError):
    message: str

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message
