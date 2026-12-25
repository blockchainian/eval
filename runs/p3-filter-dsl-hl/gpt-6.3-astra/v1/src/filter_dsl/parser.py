from collections.abc import Mapping
from decimal import Decimal

from .comparison import Comparison, Scalar
from .errors import FilterSyntaxError
from .lexer import Token, tokenize
from .program import CompiledFilter, Instruction, JumpIf, Unary


_PRECEDENCE = {"(": 0, "OR": 1, "AND": 2, "NOT": 3}
_SCALAR_OPERATORS = {"==", "!=", "<", "<=", ">", ">=", "CONTAINS"}
_CONSTANTS: dict[str, Scalar] = {"TRUE": True, "FALSE": False, "NULL": None}


class _Parser:
    def __init__(self, expression: str) -> None:
        self._tokens = tokenize(expression)
        self._current = next(self._tokens)
        self._instructions: list[Instruction] = []
        self._operators: list[tuple[str, int]] = []

    def _advance(self) -> Token:
        token = self._current
        self._current = next(self._tokens)
        return token

    def _expect(self, kind: str) -> Token:
        if self._current.kind != kind:
            raise FilterSyntaxError(f"Expected {kind}", self._current.position)
        return self._advance()

    def _scalar(self) -> Scalar:
        token = self._current
        if token.kind in _CONSTANTS:
            self._advance()
            return _CONSTANTS[token.kind]
        if token.kind == "STRING":
            return self._advance().text
        if token.kind == "NUMBER":
            number = self._advance().text
            if "." in number:
                return float(number)
            # Decimal avoids Python's configurable digit limit on int(str).
            return int(Decimal(number))

        raise FilterSyntaxError("Expected a scalar literal", token.position)

    def _list(self) -> tuple[Scalar, ...]:
        self._expect("[")
        elements: list[Scalar] = []
        if self._current.kind != "]":
            elements.append(self._scalar())
            while self._current.kind == ",":
                self._advance()
                elements.append(self._scalar())
        self._expect("]")
        return tuple(elements)

    def _comparison(self) -> Comparison:
        path = [self._expect("IDENT").text]
        while self._current.kind == ".":
            self._advance()
            path.append(self._expect("IDENT").text)

        operator = self._current.kind
        if operator == "IN":
            self._advance()
            return Comparison(tuple(path), operator, self._list())
        if operator not in _SCALAR_OPERATORS:
            raise FilterSyntaxError("Expected a comparison operator", self._current.position)

        self._advance()
        return Comparison(tuple(path), operator, self._scalar())

    def _finish_operators(self, precedence: int) -> None:
        while self._operators and _PRECEDENCE[self._operators[-1][0]] >= precedence:
            operator, index = self._operators.pop()
            if operator == "NOT":
                self._instructions.append(Unary.NOT)
            else:
                # The right operand ends here. Skip it when the left decides the result.
                self._instructions[index] = JumpIf(operator == "OR", len(self._instructions))

    def parse(self) -> CompiledFilter:
        while True:
            while self._current.kind in {"NOT", "("}:
                self._operators.append((self._advance().kind, len(self._instructions)))
            self._instructions.append(self._comparison())

            while self._current.kind == ")":
                self._finish_operators(1)
                if not self._operators:
                    raise FilterSyntaxError("Unexpected ')'", self._current.position)
                self._operators.pop()
                self._advance()

            operator = self._current.kind
            if operator == "EOF":
                self._finish_operators(1)
                if self._operators:
                    raise FilterSyntaxError("Expected ')'", self._current.position)
                return CompiledFilter(tuple(self._instructions))

            if operator not in {"AND", "OR"}:
                raise FilterSyntaxError("Expected AND or OR", self._current.position)

            self._finish_operators(_PRECEDENCE[operator])
            self._operators.append((operator, len(self._instructions)))
            self._instructions.append(JumpIf(operator == "OR", -1))
            self._advance()


def compile_filter(expression: str) -> CompiledFilter:
    """Parse an expression once for repeated use."""
    return _Parser(expression).parse()


def evaluate(expression: str, record: Mapping[str, object]) -> bool:
    """Test a record against a filter expression."""
    return compile_filter(expression).matches(record)
