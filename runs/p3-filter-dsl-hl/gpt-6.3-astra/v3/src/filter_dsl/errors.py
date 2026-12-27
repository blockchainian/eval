class FilterError(Exception):
    message: str

    def __init__(self, message: str) -> None:
        self.message = message
        super().__init__(message)


class FilterSyntaxError(FilterError):
    position: int

    def __init__(self, message: str, position: int) -> None:
        super().__init__(message)
        self.position = position

    def __str__(self) -> str:
        return f"{self.message} at position {self.position}"


class FilterEvaluationError(FilterError):
    pass
