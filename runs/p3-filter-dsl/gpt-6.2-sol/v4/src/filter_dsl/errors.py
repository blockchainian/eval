class FilterError(Exception):
    """Base exception for filter DSL errors."""


class LexError(FilterError):
    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        self.message = message
        self.position = position
        super().__init__(f"{message} at position {position}")


class ParseError(FilterError):
    message: str
    position: int

    def __init__(self, message: str, position: int) -> None:
        self.message = message
        self.position = position
        super().__init__(f"{message} at position {position}")


class EvalError(FilterError):
    message: str

    def __init__(self, message: str) -> None:
        self.message = message
        super().__init__(message)
