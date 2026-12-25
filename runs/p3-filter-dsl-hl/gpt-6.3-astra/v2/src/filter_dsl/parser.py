from collections.abc import Mapping

from .comparison import Comparison, Scalar
from .errors import FilterSyntaxError
from .lexer import Token, tokenize
from .program import CompiledFilter, Instruction, JumpIf


_PRECEDENCE = {"(": 0, "OR": 1, "AND": 2, "NOT": 3}
_COMPARISONS = {"==", "!=", "<", "<=", ">", ">=", "IN", "CONTAINS"}
_LITERALS = {"NUMBER", "STRING", "TRUE", "FALSE", "NULL"}


class _Parser:
    def __init__(self, expression: str) -> None:
        self.tokens = tokenize(expression)
        self.current = next(self.tokens)
        self.instructions: list[Instruction] = []
        self.pending: list[tuple[str, int]] = []

    def advance(self) -> Token:
        token = self.current
        self.current = next(self.tokens)
        return token

    def expect(self, kind: str) -> Token:
        if self.current.kind != kind:
            raise FilterSyntaxError(f"Expected {kind}", self.current.offset)
        return self.advance()

    def parse_literal(self) -> Scalar:
        if self.current.kind not in _LITERALS:
            raise FilterSyntaxError("Expected a literal", self.current.offset)
        return self.advance().value

    def parse_list(self) -> tuple[Scalar, ...]:
        self.expect("[")
        literals: list[Scalar] = []
        if self.current.kind != "]":
            literals.append(self.parse_literal())
            while self.current.kind == ",":
                self.advance()
                literals.append(self.parse_literal())
        self.expect("]")
        return tuple(literals)

    def parse_comparison(self) -> Comparison:
        path = [str(self.expect("IDENT").value)]
        while self.current.kind == ".":
            self.advance()
            path.append(str(self.expect("IDENT").value))

        if self.current.kind not in _COMPARISONS:
            raise FilterSyntaxError("Expected a comparison operator", self.current.offset)
        operator = self.advance().kind
        operand = self.parse_list() if operator == "IN" else self.parse_literal()
        return Comparison(tuple(path), operator, operand)

    def finish_operators(self, minimum_precedence: int) -> None:
        while self.pending and _PRECEDENCE[self.pending[-1][0]] >= minimum_precedence:
            operator, position = self.pending.pop()
            if operator == "NOT":
                self.instructions.append("NOT")
            else:
                # The entire right operand is now known. Skip it on a decisive left result.
                self.instructions[position] = JumpIf(operator == "OR", len(self.instructions))

    def compile(self) -> CompiledFilter:
        while True:
            while self.current.kind in {"NOT", "("}:
                self.pending.append((self.advance().kind, len(self.instructions)))
            self.instructions.append(self.parse_comparison())

            while self.current.kind == ")":
                self.finish_operators(1)
                if not self.pending:
                    raise FilterSyntaxError("Unmatched ')'", self.current.offset)
                self.pending.pop()
                self.advance()

            operator = self.current.kind
            if operator == "EOF":
                self.finish_operators(1)
                if self.pending:
                    raise FilterSyntaxError("Expected ')'", self.current.offset)
                return CompiledFilter(tuple(self.instructions))
            if operator not in {"AND", "OR"}:
                raise FilterSyntaxError("Expected AND or OR", self.current.offset)

            self.finish_operators(_PRECEDENCE[operator])
            self.pending.append((operator, len(self.instructions)))
            self.instructions.append(JumpIf(operator == "OR", -1))
            self.advance()


def compile_filter(expression: str) -> CompiledFilter:
    return _Parser(expression).compile()


def evaluate(expression: str, record: Mapping[str, object]) -> bool:
    return compile_filter(expression).matches(record)
