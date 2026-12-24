"""Compile an expression into a flat program.

Parsing and execution are both iterative, so nesting depth is not limited by
the Python call stack.
"""

from collections.abc import Iterator
from dataclasses import dataclass

from .errors import FilterSyntaxError
from .lexer import Scalar, Token, tokenize

_PRECEDENCE = {"(": 0, "or": 1, "and": 2, "not": 3}
_SCALAR_OPERATORS = frozenset({"==", "!=", "<", "<=", ">", ">=", "contains"})


@dataclass(frozen=True, slots=True)
class Comparison:
    """Set the result to the outcome of comparing a field with a literal."""

    path: tuple[str, ...]
    operator: str
    operand: Scalar | tuple[Scalar, ...]


@dataclass(frozen=True, slots=True)
class Negate:
    """Invert the result."""


@dataclass(frozen=True, slots=True)
class Jump:
    """Skip to `target` if the result equals `when`."""

    when: bool
    target: int


Instruction = Comparison | Negate | Jump


@dataclass(slots=True)
class _Pending:
    """An operator or "(" still waiting for its right operand to end."""

    kind: str
    jump_index: int = -1


def parse(expression: str) -> tuple[Instruction, ...]:
    tokens = tokenize(expression)
    program: list[Instruction] = []
    pending: list[_Pending] = []
    open_parentheses = 0

    while True:
        # An operand: any number of "NOT" and "(" followed by a comparison.
        token = next(tokens)
        while token.kind in ("not", "("):
            pending.append(_Pending(token.kind))
            if token.kind == "(":
                open_parentheses += 1
            token = next(tokens)
        program.append(_parse_comparison(token, tokens))

        # What follows an operand: closing parentheses, then an operator or the end.
        token = next(tokens)
        while token.kind == ")" and open_parentheses:
            _reduce(program, pending, _PRECEDENCE["or"])
            pending.pop()
            open_parentheses -= 1
            token = next(tokens)

        if token.kind in ("and", "or"):
            _reduce(program, pending, _PRECEDENCE[token.kind])
            pending.append(_Pending(token.kind, len(program)))
            # The target is filled in once the right operand has been compiled.
            program.append(Jump(when=token.kind == "or", target=-1))
        elif token.kind == "end" and not open_parentheses:
            _reduce(program, pending, _PRECEDENCE["or"])
            return tuple(program)
        else:
            expected = "')'" if open_parentheses else "'AND', 'OR' or end of input"
            raise FilterSyntaxError(f"expected {expected}", token.offset)


def _reduce(
    program: list[Instruction], pending: list[_Pending], precedence: int
) -> None:
    """Complete the pending operators that bind at least as tightly."""
    while pending and _PRECEDENCE[pending[-1].kind] >= precedence:
        operator = pending.pop()
        if operator.kind == "not":
            program.append(Negate())
        else:
            when = operator.kind == "or"
            program[operator.jump_index] = Jump(when=when, target=len(program))


def _parse_comparison(token: Token, tokens: Iterator[Token]) -> Comparison:
    path: list[str] = []
    while True:
        if token.kind != "identifier":
            raise FilterSyntaxError("expected a field name", token.offset)
        path.append(str(token.value))
        token = next(tokens)
        if token.kind != ".":
            break
        token = next(tokens)

    operator = token.kind
    if operator == "in":
        return Comparison(tuple(path), operator, _parse_list(tokens))
    if operator in _SCALAR_OPERATORS:
        return Comparison(tuple(path), operator, _parse_literal(next(tokens)))
    raise FilterSyntaxError("expected a comparison operator", token.offset)


def _parse_literal(token: Token) -> Scalar:
    if token.kind != "literal":
        raise FilterSyntaxError("expected a literal", token.offset)
    return token.value


def _parse_list(tokens: Iterator[Token]) -> tuple[Scalar, ...]:
    token = next(tokens)
    if token.kind != "[":
        raise FilterSyntaxError("expected '['", token.offset)

    elements: list[Scalar] = []
    token = next(tokens)
    if token.kind == "]":
        return ()

    while True:
        elements.append(_parse_literal(token))
        token = next(tokens)
        if token.kind == "]":
            return tuple(elements)
        if token.kind != ",":
            raise FilterSyntaxError("expected ',' or ']'", token.offset)
        token = next(tokens)
