from dataclasses import dataclass
from typing import Literal, cast

from .comparison import Comparison, Scalar
from .errors import FilterSyntaxError
from .lexer import Token, tokenize_filter


@dataclass(frozen=True, slots=True)
class FilterJump:
    jump_if_true: bool
    target_index: int


FilterInstruction = Comparison | FilterJump | Literal["NOT"]
_PRECEDENCE = {"(": 0, "OR": 1, "AND": 2, "NOT": 3}
_COMPARISON_OPERATORS = {"==", "!=", "<", "<=", ">", ">=", "CONTAINS", "IN"}
_SCALAR_KINDS = {"STRING", "NUMBER", "TRUE", "FALSE", "NULL"}


class FilterParser:
    def __init__(self, expression: str) -> None:
        self.tokens = tokenize_filter(expression)
        self.current_token = next(self.tokens)
        self.instructions: list[FilterInstruction] = []
        self.pending_operators: list[tuple[str, int]] = []

    def _consume_token(self) -> Token:
        token = self.current_token
        self.current_token = next(self.tokens)
        return token

    def _parse_scalar(self) -> Scalar:
        if self.current_token.kind not in _SCALAR_KINDS:
            raise FilterSyntaxError("Expected a scalar literal", self.current_token.offset)
        return self._consume_token().literal

    def _parse_membership_list(self) -> tuple[Scalar, ...]:
        if self.current_token.kind != "[":
            raise FilterSyntaxError("Expected '['", self.current_token.offset)
        self._consume_token()

        literals: list[Scalar] = []
        if self.current_token.kind != "]":
            literals.append(self._parse_scalar())
            while self.current_token.kind == ",":
                self._consume_token()
                literals.append(self._parse_scalar())

        if self.current_token.kind != "]":
            raise FilterSyntaxError("Expected ']'", self.current_token.offset)
        self._consume_token()
        return tuple(literals)

    def _parse_comparison(self) -> Comparison:
        field_path: list[str] = []
        while True:
            if self.current_token.kind != "IDENT":
                raise FilterSyntaxError("Expected a field name", self.current_token.offset)
            field_path.append(cast(str, self._consume_token().literal))
            if self.current_token.kind != ".":
                break
            self._consume_token()

        if self.current_token.kind not in _COMPARISON_OPERATORS:
            raise FilterSyntaxError("Expected a comparison operator", self.current_token.offset)
        operator = self._consume_token().kind
        operand = self._parse_membership_list() if operator == "IN" else self._parse_scalar()
        return Comparison(tuple(field_path), operator, operand)

    def _finish_operators(self, min_precedence: int) -> None:
        while self.pending_operators:
            operator, index = self.pending_operators[-1]
            if _PRECEDENCE[operator] < min_precedence:
                break
            self.pending_operators.pop()

            if operator == "NOT":
                self.instructions.append("NOT")
            else:
                # The right operand is complete. A short circuit skips all of it.
                self.instructions[index] = FilterJump(operator == "OR", len(self.instructions))

    def parse_filter(self) -> tuple[FilterInstruction, ...]:
        while True:
            while self.current_token.kind in {"NOT", "("}:
                self.pending_operators.append((self._consume_token().kind, len(self.instructions)))
            self.instructions.append(self._parse_comparison())

            while self.current_token.kind == ")":
                self._finish_operators(1)
                if not self.pending_operators:
                    raise FilterSyntaxError("Unexpected ')'", self.current_token.offset)
                self.pending_operators.pop()
                self._consume_token()

            operator = self.current_token.kind
            if operator == "EOF":
                self._finish_operators(1)
                if self.pending_operators:
                    raise FilterSyntaxError("Expected ')'", self.current_token.offset)
                return tuple(self.instructions)

            if operator not in {"AND", "OR"}:
                raise FilterSyntaxError("Expected AND or OR", self.current_token.offset)
            self._finish_operators(_PRECEDENCE[operator])
            self.pending_operators.append((operator, len(self.instructions)))
            self.instructions.append(FilterJump(operator == "OR", -1))
            self._consume_token()
