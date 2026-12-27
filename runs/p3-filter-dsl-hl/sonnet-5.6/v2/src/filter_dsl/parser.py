"""Iterative operator-precedence parser producing a flat filter program.

The program runs against a single boolean result register, so neither parsing
nor evaluation recurses, however deeply the expression is nested.
"""

from collections.abc import Iterator
from dataclasses import dataclass

from .errors import FilterSyntaxError
from .lexer import Scalar, Token, tokenize

_COMPARISON_OPERATORS = frozenset({"==", "!=", "<", "<=", ">", ">=", "in", "contains"})
_PRECEDENCE_BY_OPERATOR = {"(": 0, "or": 1, "and": 2, "not": 3}


@dataclass(frozen=True)
class Comparison:
    """Set the result to the outcome of comparing a field with a literal."""

    path: tuple[str, ...]
    operator: str
    literal: Scalar | tuple[Scalar, ...]


@dataclass(frozen=True)
class Negation:
    """Invert the result."""


@dataclass(frozen=True)
class Jump:
    """Skip to the target instruction when the result equals the condition."""

    condition: bool
    target: int


Instruction = Comparison | Negation | Jump


@dataclass
class _PendingOperator:
    symbol: str
    # Position of the short-circuit jump to patch, for "and" / "or"
    jump_index: int = -1


def parse_filter(expression: str) -> tuple[Instruction, ...]:
    tokens = tokenize(expression)
    program: list[Instruction] = []
    operator_stack: list[_PendingOperator] = []

    while True:
        # Operand position: any number of prefixes, then one comparison
        token = next(tokens)
        while token.kind in ("not", "("):
            operator_stack.append(_PendingOperator(token.kind))
            token = next(tokens)
        program.append(_parse_comparison(token, tokens))

        # Operator position: close groups until a binary operator or the end
        token = next(tokens)
        while token.kind == ")":
            _reduce_operators(program, operator_stack, _PRECEDENCE_BY_OPERATOR["or"])
            if not operator_stack:
                raise FilterSyntaxError("unmatched ')'", token.offset)
            operator_stack.pop()
            token = next(tokens)

        if token.kind in ("and", "or"):
            _reduce_operators(program, operator_stack, _PRECEDENCE_BY_OPERATOR[token.kind])
            operator_stack.append(_PendingOperator(token.kind, jump_index=len(program)))
            # Placeholder until the right operand has been emitted
            program.append(Jump(token.kind == "or", target=-1))
        elif token.kind == "end":
            _reduce_operators(program, operator_stack, _PRECEDENCE_BY_OPERATOR["or"])
            if operator_stack:
                raise FilterSyntaxError("expected ')'", token.offset)
            return tuple(program)
        else:
            raise FilterSyntaxError("expected 'and', 'or', or end of input", token.offset)


def _reduce_operators(
    program: list[Instruction],
    operator_stack: list[_PendingOperator],
    min_precedence: int,
) -> None:
    while operator_stack and _PRECEDENCE_BY_OPERATOR[operator_stack[-1].symbol] >= min_precedence:
        pending_operator = operator_stack.pop()
        if pending_operator.symbol == "not":
            program.append(Negation())
        else:
            is_or = pending_operator.symbol == "or"
            program[pending_operator.jump_index] = Jump(is_or, target=len(program))


def _parse_comparison(first_token: Token, tokens: Iterator[Token]) -> Comparison:
    # Dotted field path
    token = first_token
    path: list[str] = []
    while True:
        if token.kind != "identifier":
            raise FilterSyntaxError("expected a field name", token.offset)
        path.append(token.name)
        token = next(tokens)
        if token.kind != ".":
            break
        token = next(tokens)

    # Operator and right-hand operand
    if token.kind not in _COMPARISON_OPERATORS:
        raise FilterSyntaxError("expected a comparison operator", token.offset)
    operator = token.kind
    if operator == "in":
        literal = _parse_literal_list(tokens)
    else:
        literal = _parse_literal(next(tokens))
    return Comparison(tuple(path), operator, literal)


def _parse_literal_list(tokens: Iterator[Token]) -> tuple[Scalar, ...]:
    token = next(tokens)
    if token.kind != "[":
        raise FilterSyntaxError("expected '['", token.offset)

    token = next(tokens)
    if token.kind == "]":
        return ()

    literals: list[Scalar] = []
    while True:
        literals.append(_parse_literal(token))
        token = next(tokens)
        if token.kind == "]":
            return tuple(literals)
        if token.kind != ",":
            raise FilterSyntaxError("expected ',' or ']'", token.offset)
        token = next(tokens)


def _parse_literal(token: Token) -> Scalar:
    if token.kind != "literal":
        raise FilterSyntaxError("expected a literal", token.offset)
    return token.literal
