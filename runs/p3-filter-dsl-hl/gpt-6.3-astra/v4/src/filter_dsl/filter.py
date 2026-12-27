from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Literal, TypeVar

from .comparison import Comparison
from .errors import FilterSyntaxError
from .lexer import Token, tokenize
from .types import Scalar

_Record = TypeVar("_Record", bound=Mapping[str, object])


def evaluate(expression: str, record: Mapping[str, object]) -> bool:
    return compile_filter(expression).matches(record)


def compile_filter(expression: str) -> "CompiledFilter":
    return _FilterParser(expression).compile()


@dataclass(frozen=True, slots=True)
class _Jump:
    skip_on: bool
    target: int


_Instruction = Comparison | _Jump | Literal["NOT"]


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    _instructions: tuple[_Instruction, ...]

    def matches(self, record: Mapping[str, object]) -> bool:
        matched = False
        index = 0
        while index < len(self._instructions):
            instruction = self._instructions[index]
            if isinstance(instruction, Comparison):
                matched = instruction.matches(record)
            elif isinstance(instruction, _Jump):
                if matched == instruction.skip_on:
                    index = instruction.target
                    continue
            else:
                matched = not matched
            index += 1
        return matched

    def filter(self, records: Iterable[_Record]) -> list[_Record]:
        return [record for record in records if self.matches(record)]


_PRECEDENCE = {"OR": 1, "AND": 2, "NOT": 3}
_SCALAR_OPERATORS = {"==", "!=", "<", "<=", ">", ">=", "CONTAINS"}


class _FilterParser:
    def __init__(self, expression: str) -> None:
        self._tokens = tokenize(expression)
        self._current = next(self._tokens)
        self._instructions: list[_Instruction] = []
        self._pending: list[tuple[str, int]] = []

    def compile(self) -> CompiledFilter:
        while True:
            while self._current.kind in ("(", "NOT"):
                self._pending.append((self._advance().kind, len(self._instructions)))
            self._instructions.append(self._parse_comparison())

            while self._current.kind == ")":
                self._finish_operators()
                if not self._pending:
                    raise FilterSyntaxError("Unexpected ')'", self._current.offset)
                self._pending.pop()
                self._advance()

            operator = self._current.kind
            if operator == "EOF":
                self._finish_operators()
                if self._pending:
                    raise FilterSyntaxError("Expected ')'", self._current.offset)
                return CompiledFilter(tuple(self._instructions))

            if operator not in ("AND", "OR"):
                raise FilterSyntaxError("Expected AND or OR", self._current.offset)

            self._finish_operators(_PRECEDENCE[operator])
            # The end of the right operand becomes the short-circuit target.
            self._pending.append((operator, len(self._instructions)))
            self._instructions.append(_Jump(skip_on=operator == "OR", target=-1))
            self._advance()

    def _finish_operators(self, minimum_precedence: int = 0) -> None:
        while self._pending:
            operator, index = self._pending[-1]
            if operator == "(" or _PRECEDENCE[operator] < minimum_precedence:
                break

            self._pending.pop()
            if operator == "NOT":
                self._instructions.append("NOT")
            else:
                self._instructions[index] = _Jump(
                    skip_on=operator == "OR", target=len(self._instructions)
                )

    def _parse_comparison(self) -> Comparison:
        path = [self._parse_identifier()]
        while self._current.kind == ".":
            self._advance()
            path.append(self._parse_identifier())

        operator = self._current.kind
        if operator == "IN":
            self._advance()
            return Comparison(tuple(path), operator, self._parse_list())
        if operator not in _SCALAR_OPERATORS:
            raise FilterSyntaxError("Expected comparison operator", self._current.offset)
        self._advance()
        return Comparison(tuple(path), operator, self._expect("SCALAR").value)

    def _parse_identifier(self) -> str:
        name = self._expect("IDENT").value
        assert isinstance(name, str)
        return name

    def _parse_list(self) -> tuple[Scalar, ...]:
        self._expect("[")
        elements: list[Scalar] = []
        if self._current.kind != "]":
            elements.append(self._expect("SCALAR").value)
            while self._current.kind == ",":
                self._advance()
                elements.append(self._expect("SCALAR").value)
        self._expect("]")
        return tuple(elements)

    def _expect(self, kind: str) -> Token:
        if self._current.kind != kind:
            raise FilterSyntaxError(f"Expected {kind}", self._current.offset)
        return self._advance()

    def _advance(self) -> Token:
        token = self._current
        self._current = next(self._tokens)
        return token
