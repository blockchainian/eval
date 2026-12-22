from dataclasses import dataclass
from typing import cast

from .errors import FilterSyntaxError
from .lexer import Scalar, Token, scan_tokens

_COMPARISONS = {"==", "!=", "<", "<=", ">", ">=", "in", "contains"}
_PRECEDENCE = {"(": 0, "or": 1, "and": 2, "not": 3}


@dataclass(frozen=True, slots=True)
class Comparison:
    path: tuple[str, ...]
    operator: str
    operand: Scalar | tuple[Scalar, ...]


@dataclass(frozen=True, slots=True)
class Jump:
    when: bool
    target: int


@dataclass(frozen=True, slots=True)
class Negate:
    pass


Instruction = Comparison | Jump | Negate


@dataclass(frozen=True, slots=True)
class _PendingOperator:
    kind: str
    instruction_index: int = -1


class _Parser:
    def __init__(self, expression: str) -> None:
        self._tokens = scan_tokens(expression)
        self._current = next(self._tokens)
        self._instructions: list[Instruction] = []
        self._operators: list[_PendingOperator] = []

    def _advance(self) -> Token:
        token = self._current
        self._current = next(self._tokens)
        return token

    def _expect(self, kind: str, message: str) -> Token:
        if self._current.kind != kind:
            raise FilterSyntaxError(message, self._current.offset)
        return self._advance()

    def _read_list(self) -> tuple[Scalar, ...]:
        self._expect("[", "Expected '[' after 'in'")
        operands: list[Scalar] = []
        if self._current.kind != "]":
            while True:
                operands.append(self._expect("scalar", "Expected a scalar literal").literal)
                if self._current.kind != ",":
                    break
                self._advance()
        self._expect("]", "Expected ']'")
        return tuple(operands)

    def _read_comparison(self) -> Comparison:
        identifier = self._expect("identifier", "Expected a field name")
        path = [cast(str, identifier.literal)]
        while self._current.kind == ".":
            self._advance()
            identifier = self._expect("identifier", "Expected a field name after '.'")
            path.append(cast(str, identifier.literal))

        if self._current.kind not in _COMPARISONS:
            raise FilterSyntaxError("Expected a comparison operator", self._current.offset)
        operator = self._advance().kind
        operand: Scalar | tuple[Scalar, ...]
        if operator == "in":
            operand = self._read_list()
        else:
            operand = self._expect("scalar", "Expected a scalar literal").literal
        return Comparison(tuple(path), operator, operand)

    def _finish_operator(self) -> None:
        operator = self._operators.pop()
        if operator.kind == "not":
            self._instructions.append(Negate())
        else:
            self._instructions[operator.instruction_index] = Jump(
                when=operator.kind == "or",
                target=len(self._instructions),
            )

    def _finish_group(self) -> None:
        while self._operators and self._operators[-1].kind != "(":
            self._finish_operator()

    def parse(self) -> tuple[Instruction, ...]:
        expecting_operand = True
        while True:
            kind = self._current.kind
            if expecting_operand:
                if kind in ("not", "("):
                    self._operators.append(_PendingOperator(self._advance().kind))
                else:
                    self._instructions.append(self._read_comparison())
                    expecting_operand = False
            elif kind in ("and", "or"):
                while self._operators and _PRECEDENCE[self._operators[-1].kind] >= _PRECEDENCE[kind]:
                    self._finish_operator()
                # The jump target becomes known when the right operand ends.
                index = len(self._instructions)
                self._instructions.append(Jump(when=kind == "or", target=-1))
                self._operators.append(_PendingOperator(kind, index))
                self._advance()
                expecting_operand = True
            elif kind == ")":
                self._finish_group()
                if not self._operators:
                    raise FilterSyntaxError("Unexpected ')'", self._current.offset)
                self._operators.pop()
                self._advance()
            elif kind == "end":
                self._finish_group()
                if self._operators:
                    raise FilterSyntaxError("Expected ')'", self._current.offset)
                return tuple(self._instructions)
            else:
                raise FilterSyntaxError("Expected a boolean operator or ')'", self._current.offset)


def parse_filter(expression: str) -> tuple[Instruction, ...]:
    return _Parser(expression).parse()
