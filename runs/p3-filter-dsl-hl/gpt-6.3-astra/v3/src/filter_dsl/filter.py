import re
from collections.abc import Iterable, Iterator, Mapping
from dataclasses import dataclass
from decimal import Decimal
from typing import Literal, NamedTuple, TypeVar

from .comparison import Comparison
from .errors import FilterSyntaxError
from .types import Scalar


_Record = TypeVar("_Record", bound=Mapping[str, object])
_KEYWORD_LITERALS = {"true": True, "false": False, "null": None}
_KEYWORDS = {"not", "and", "or", "in", "contains"}
_COMPARISONS = {"==", "!=", "<", "<=", ">", ">=", "in", "contains"}
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}
_TOKEN_PATTERN = re.compile(
    r"[ \t\n\r]+|[A-Za-z_][A-Za-z_0-9]*|-?[0-9]+(?:\.[0-9]*)?"
    r"""|[=!<>]=|[<>()\[\],.'"]"""
)


class _Token(NamedTuple):
    kind: str
    position: int
    literal: Scalar = None


def _read_string(expression: str, start: int) -> tuple[str, int]:
    quote = expression[start]
    chars = []
    pos = start + 1
    while pos < len(expression):
        char = expression[pos]
        if char == quote:
            return "".join(chars), pos + 1
        if char == "\\":
            if pos + 1 == len(expression):
                break
            if expression[pos + 1] not in _ESCAPES:
                raise FilterSyntaxError("Invalid escape", pos)
            pos += 1
            char = _ESCAPES[expression[pos]]
        chars.append(char)
        pos += 1
    raise FilterSyntaxError("Unterminated string", len(expression))


def _scan_tokens(expression: str) -> Iterator[_Token]:
    pos = 0
    while pos < len(expression):
        match = _TOKEN_PATTERN.match(expression, pos)
        if not match:
            raise FilterSyntaxError("Unexpected character", pos)

        start = pos
        pos = match.end()
        raw = match.group()
        if raw.isspace():
            continue
        if raw in ('"', "'"):
            literal, pos = _read_string(expression, start)
            yield _Token("scalar", start, literal)
        elif raw[0].isdigit() or raw[0] == "-":
            if raw.endswith("."):
                raise FilterSyntaxError("Expected fractional digits", pos - 1)
            # Decimal avoids Python's digit limit on int(string).
            number = float(raw) if "." in raw else int(Decimal(raw))
            yield _Token("scalar", start, number)
        elif raw.isidentifier():
            word = raw.lower()
            if word in _KEYWORD_LITERALS:
                yield _Token("scalar", start, _KEYWORD_LITERALS[word])
            elif word in _KEYWORDS:
                yield _Token(word, start)
            else:
                yield _Token("identifier", start, raw)
        else:
            yield _Token(raw, start)
    yield _Token("end", pos)


@dataclass(frozen=True, slots=True)
class _Jump:
    skip_if: bool
    target: int


_Instruction = Comparison | Literal["not"] | _Jump


@dataclass(frozen=True, slots=True)
class CompiledFilter:
    _instructions: tuple[_Instruction, ...]

    def matches(self, record: Mapping[str, object]) -> bool:
        result = False
        index = 0
        while index < len(self._instructions):
            instruction = self._instructions[index]
            if isinstance(instruction, Comparison):
                result = instruction.matches(record)
            elif isinstance(instruction, _Jump):
                if result == instruction.skip_if:
                    index = instruction.target
                    continue
            else:
                result = not result
            index += 1
        return result

    def filter(self, records: Iterable[_Record]) -> list[_Record]:
        return [record for record in records if self.matches(record)]


_PRECEDENCE = {"(": 0, "or": 1, "and": 2, "not": 3}


class _FilterCompiler:
    def __init__(self, expression: str) -> None:
        self._tokens = _scan_tokens(expression)
        self._current = next(self._tokens)
        self._instructions: list[_Instruction] = []
        self._operators: list[tuple[str, int]] = []

    def _take_token(self) -> _Token:
        token = self._current
        self._current = next(self._tokens)
        return token

    def _expect_token(self, kind: str) -> _Token:
        if self._current.kind != kind:
            raise FilterSyntaxError(f"Expected {kind}", self._current.position)
        return self._take_token()

    def _read_list(self) -> tuple[Scalar, ...]:
        self._expect_token("[")
        literals = []
        if self._current.kind != "]":
            literals.append(self._expect_token("scalar").literal)
            while self._current.kind == ",":
                self._take_token()
                literals.append(self._expect_token("scalar").literal)
        self._expect_token("]")
        return tuple(literals)

    def _read_comparison(self) -> Comparison:
        path = [str(self._expect_token("identifier").literal)]
        while self._current.kind == ".":
            self._take_token()
            path.append(str(self._expect_token("identifier").literal))

        if self._current.kind not in _COMPARISONS:
            raise FilterSyntaxError("Expected comparison operator", self._current.position)
        operator = self._take_token().kind
        operand = self._read_list() if operator == "in" else self._expect_token("scalar").literal
        return Comparison(tuple(path), operator, operand)

    def _finish_operators(self, min_precedence: int) -> None:
        # The end of the right operand is the short-circuit destination.
        while self._operators and _PRECEDENCE[self._operators[-1][0]] >= min_precedence:
            operator, index = self._operators.pop()
            if operator == "not":
                self._instructions.append("not")
            else:
                self._instructions[index] = _Jump(operator == "or", len(self._instructions))

    def compile_filter(self) -> CompiledFilter:
        while True:
            while self._current.kind in {"not", "("}:
                self._operators.append((self._take_token().kind, len(self._instructions)))
            self._instructions.append(self._read_comparison())

            while self._current.kind == ")":
                self._finish_operators(1)
                if not self._operators:
                    raise FilterSyntaxError("Unexpected ')'", self._current.position)
                self._operators.pop()
                self._take_token()

            if self._current.kind not in {"and", "or"}:
                break
            operator = self._take_token().kind
            self._finish_operators(_PRECEDENCE[operator])
            self._operators.append((operator, len(self._instructions)))
            self._instructions.append(_Jump(operator == "or", -1))

        self._finish_operators(1)
        if self._operators:
            raise FilterSyntaxError("Expected ')'", self._current.position)
        if self._current.kind != "end":
            raise FilterSyntaxError("Unexpected token", self._current.position)
        return CompiledFilter(tuple(self._instructions))


def compile_filter(expression: str) -> CompiledFilter:
    return _FilterCompiler(expression).compile_filter()


def evaluate(expression: str, record: Mapping[str, object]) -> bool:
    return compile_filter(expression).matches(record)
