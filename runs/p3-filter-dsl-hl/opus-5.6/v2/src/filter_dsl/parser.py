"""Parse a filter expression into a program.

Boolean operators are parsed with an explicit stack of pending operators
instead of recursive functions, so nesting depth is not limited by the Python
call stack.
"""

from dataclasses import dataclass
from typing import TypeAlias

from filter_dsl.conditions import (
    Condition,
    ContainmentCondition,
    EqualityCondition,
    FieldPath,
    InequalityCondition,
    MembershipCondition,
    OrderingCondition,
    OrderingOperator,
    ScalarLiteral,
)
from filter_dsl.errors import FilterSyntaxError
from filter_dsl.lexer import Token, TokenKind, tokenize
from filter_dsl.program import Instruction, JumpIfFalse, JumpIfTrue, Negate, Program


@dataclass(frozen=True, slots=True)
class _OpenParenthesis:
    """A '(' waiting for its ')'."""


@dataclass(frozen=True, slots=True)
class _PendingNot:
    """A NOT waiting for the end of its operand."""


@dataclass(frozen=True, slots=True)
class _PendingAnd:
    """An AND waiting for the end of its right operand."""

    jump_index: int


@dataclass(frozen=True, slots=True)
class _PendingOr:
    """An OR waiting for the end of its right operand."""

    jump_index: int


_PendingOperator: TypeAlias = _OpenParenthesis | _PendingNot | _PendingAnd | _PendingOr

_ORDERING_OPERATORS: dict[TokenKind, OrderingOperator] = {
    TokenKind.LESS: OrderingOperator.LESS,
    TokenKind.LESS_OR_EQUAL: OrderingOperator.LESS_OR_EQUAL,
    TokenKind.GREATER: OrderingOperator.GREATER,
    TokenKind.GREATER_OR_EQUAL: OrderingOperator.GREATER_OR_EQUAL,
}


def parse_filter(expression: str) -> Program:
    """Parse `expression`, raising `FilterSyntaxError` if it is malformed."""
    return _Parser(expression).parse()


class _Parser:
    def __init__(self, expression: str) -> None:
        self._tokens = tokenize(expression)
        self._current_token: Token = next(self._tokens)
        self._instructions: list[Instruction] = []
        self._pending_operators: list[_PendingOperator] = []

    def parse(self) -> Program:
        while True:
            self._parse_operand_prefixes()
            self._instructions.append(self._parse_condition())
            self._close_parentheses()

            if self._current_token.kind is TokenKind.AND:
                self._begin_and()
            elif self._current_token.kind is TokenKind.OR:
                self._begin_or()
            else:
                break

        self._finish_operators((_PendingNot, _PendingAnd, _PendingOr))

        if self._pending_operators:
            raise self._build_unexpected_token_error("AND, OR or ')'")
        if self._current_token.kind is not TokenKind.END:
            raise self._build_unexpected_token_error("AND, OR or end of input")

        return tuple(self._instructions)

    # Boolean operators

    def _parse_operand_prefixes(self) -> None:
        while True:
            if self._current_token.kind is TokenKind.NOT:
                self._pending_operators.append(_PendingNot())
            elif self._current_token.kind is TokenKind.LEFT_PARENTHESIS:
                self._pending_operators.append(_OpenParenthesis())
            else:
                return
            self._advance()

    def _close_parentheses(self) -> None:
        while self._current_token.kind is TokenKind.RIGHT_PARENTHESIS:
            self._finish_operators((_PendingNot, _PendingAnd, _PendingOr))

            if not self._pending_operators:
                raise self._build_unexpected_token_error("AND, OR or end of input")

            self._pending_operators.pop()
            self._advance()

    def _begin_and(self) -> None:
        self._finish_operators((_PendingNot, _PendingAnd))
        self._pending_operators.append(_PendingAnd(self._reserve_jump()))
        self._advance()

    def _begin_or(self) -> None:
        self._finish_operators((_PendingNot, _PendingAnd, _PendingOr))
        self._pending_operators.append(_PendingOr(self._reserve_jump()))
        self._advance()

    def _reserve_jump(self) -> int:
        """Hold a slot for a jump whose target is known once its operator finishes."""
        jump_index = len(self._instructions)
        self._instructions.append(JumpIfFalse(jump_index + 1))
        return jump_index

    def _finish_operators(self, operator_types: tuple[type[_PendingOperator], ...]) -> None:
        """Finish the innermost pending operators for as long as they are of the given types."""
        while self._pending_operators and isinstance(self._pending_operators[-1], operator_types):
            pending_operator = self._pending_operators.pop()
            operand_end = len(self._instructions)

            if isinstance(pending_operator, _PendingNot):
                self._instructions.append(Negate())
            elif isinstance(pending_operator, _PendingAnd):
                self._instructions[pending_operator.jump_index] = JumpIfFalse(operand_end)
            elif isinstance(pending_operator, _PendingOr):
                self._instructions[pending_operator.jump_index] = JumpIfTrue(operand_end)

    # Atomic comparisons

    def _parse_condition(self) -> Condition:
        field_path = self._parse_field_path()
        operator_kind = self._current_token.kind

        if operator_kind is TokenKind.EQUAL:
            self._advance()
            return EqualityCondition(field_path, self._parse_scalar_literal())

        if operator_kind is TokenKind.NOT_EQUAL:
            self._advance()
            return InequalityCondition(field_path, self._parse_scalar_literal())

        if operator_kind in _ORDERING_OPERATORS:
            self._advance()
            ordering_operator = _ORDERING_OPERATORS[operator_kind]
            return OrderingCondition(field_path, ordering_operator, self._parse_scalar_literal())

        if operator_kind is TokenKind.IN:
            self._advance()
            return MembershipCondition(field_path, self._parse_literal_list())

        if operator_kind is TokenKind.CONTAINS:
            self._advance()
            return ContainmentCondition(field_path, self._parse_scalar_literal())

        raise self._build_unexpected_token_error("a comparison operator")

    def _parse_field_path(self) -> FieldPath:
        field_names = [self._consume(TokenKind.IDENTIFIER, "a field name").text]

        while self._current_token.kind is TokenKind.DOT:
            self._advance()
            field_names.append(self._consume(TokenKind.IDENTIFIER, "a field name").text)

        return tuple(field_names)

    def _parse_scalar_literal(self) -> ScalarLiteral:
        return self._consume(TokenKind.LITERAL, "a literal").literal

    def _parse_literal_list(self) -> tuple[ScalarLiteral, ...]:
        self._consume(TokenKind.LEFT_BRACKET, "'['")

        if self._current_token.kind is TokenKind.RIGHT_BRACKET:
            self._advance()
            return ()

        literals = [self._parse_scalar_literal()]
        while self._current_token.kind is TokenKind.COMMA:
            self._advance()
            literals.append(self._parse_scalar_literal())

        self._consume(TokenKind.RIGHT_BRACKET, "',' or ']'")
        return tuple(literals)

    # Token stream

    def _consume(self, expected_kind: TokenKind, expectation: str) -> Token:
        token = self._current_token
        if token.kind is not expected_kind:
            raise self._build_unexpected_token_error(expectation)

        self._advance()
        return token

    def _advance(self) -> None:
        self._current_token = next(self._tokens)

    def _build_unexpected_token_error(self, expectation: str) -> FilterSyntaxError:
        token = self._current_token
        found = "end of input" if token.kind is TokenKind.END else repr(token.text)
        return FilterSyntaxError(f"Expected {expectation}, found {found}", token.offset)
