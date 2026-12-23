"""Translates a filter expression into a program."""

from dataclasses import dataclass
from enum import IntEnum

from .comparisons import (
    Comparison,
    ContainmentComparison,
    EqualComparison,
    MembershipComparison,
    NotEqualComparison,
    OrderingComparison,
    OrderingOperator,
    Scalar,
)
from .errors import FilterSyntaxError
from .lexer import Token, TokenKind, tokenize
from .program import Instruction, Negate, Program, SkipRightOperand

_ORDERING_OPERATORS = {
    TokenKind.LESS: OrderingOperator.LESS,
    TokenKind.LESS_OR_EQUAL: OrderingOperator.LESS_OR_EQUAL,
    TokenKind.GREATER: OrderingOperator.GREATER,
    TokenKind.GREATER_OR_EQUAL: OrderingOperator.GREATER_OR_EQUAL,
}


class _Precedence(IntEnum):
    """Binding strength; an open group is lowest so no operator reaches past it."""

    GROUP = 0
    OR = 1
    AND = 2
    NOT = 3


@dataclass(frozen=True, slots=True)
class _PendingOperator:
    """An operator, or open group, whose last operand is still being parsed."""

    precedence: _Precedence
    instruction_index: int
    """Where its first instruction belongs in the program."""


def parse_filter(expression: str) -> Program:
    return _Parser(expression).parse()


class _Parser:
    """Operator-precedence parser that keeps nesting on an explicit stack."""

    def __init__(self, expression: str) -> None:
        self._tokens = tokenize(expression)
        self._current = next(self._tokens)
        self._instructions: list[Instruction | None] = []
        self._pending: list[_PendingOperator] = []

    def parse(self) -> Program:
        self._parse_operand()

        while self._current.kind is not TokenKind.END:
            if self._accept(TokenKind.AND):
                self._begin_binary_operator(_Precedence.AND)
                self._parse_operand()
            elif self._accept(TokenKind.OR):
                self._begin_binary_operator(_Precedence.OR)
                self._parse_operand()
            elif self._current.kind is TokenKind.RIGHT_PARENTHESIS:
                self._close_group()
            else:
                raise self._unexpected_token("'AND', 'OR' or end of input")

        self._complete_operators(_Precedence.OR)
        if self._pending:
            raise self._unexpected_token("')'")

        return tuple(
            instruction for instruction in self._instructions if instruction is not None
        )

    # Boolean structure

    def _parse_operand(self) -> None:
        """Parse any `NOT` and `(` prefixes, then the comparison they apply to."""
        while True:
            if self._accept(TokenKind.NOT):
                self._push_pending(_Precedence.NOT)
            elif self._accept(TokenKind.LEFT_PARENTHESIS):
                self._push_pending(_Precedence.GROUP)
            else:
                break

        self._instructions.append(self._parse_comparison())

    def _begin_binary_operator(self, precedence: _Precedence) -> None:
        self._complete_operators(precedence)
        self._push_pending(precedence)
        # Reserve the skip; its target is known once the right operand is parsed.
        self._instructions.append(None)

    def _close_group(self) -> None:
        self._complete_operators(_Precedence.OR)
        if not self._pending:
            raise self._unexpected_token("'AND', 'OR' or end of input")

        self._pending.pop()
        self._advance()

    def _push_pending(self, precedence: _Precedence) -> None:
        self._pending.append(_PendingOperator(precedence, len(self._instructions)))

    def _complete_operators(self, minimum_precedence: _Precedence) -> None:
        """Finish pending operators that bind at least as tightly as the minimum."""
        while self._pending and self._pending[-1].precedence >= minimum_precedence:
            operator = self._pending.pop()

            if operator.precedence is _Precedence.NOT:
                self._instructions.append(Negate())
            else:
                self._instructions[operator.instruction_index] = SkipRightOperand(
                    deciding_result=operator.precedence is _Precedence.OR,
                    target=len(self._instructions),
                )

    # Comparisons

    def _parse_comparison(self) -> Comparison:
        field_path = self._parse_field_path()
        operator = self._current

        match operator.kind:
            case TokenKind.EQUAL:
                self._advance()
                return EqualComparison(field_path, self._parse_scalar())
            case TokenKind.NOT_EQUAL:
                self._advance()
                return NotEqualComparison(field_path, self._parse_scalar())
            case TokenKind.CONTAINS:
                self._advance()
                return ContainmentComparison(field_path, self._parse_scalar())
            case TokenKind.IN:
                self._advance()
                return MembershipComparison(field_path, self._parse_scalar_list())
            case kind if kind in _ORDERING_OPERATORS:
                self._advance()
                return OrderingComparison(
                    field_path, _ORDERING_OPERATORS[kind], self._parse_scalar()
                )
            case _:
                raise self._unexpected_token("a comparison operator")

    def _parse_field_path(self) -> tuple[str, ...]:
        field_names = [self._expect(TokenKind.IDENTIFIER, "a field name").text]

        while self._accept(TokenKind.DOT):
            field_names.append(self._expect(TokenKind.IDENTIFIER, "a field name").text)

        return tuple(field_names)

    def _parse_scalar(self) -> Scalar:
        return self._expect(TokenKind.LITERAL, "a literal").literal

    def _parse_scalar_list(self) -> tuple[Scalar, ...]:
        self._expect(TokenKind.LEFT_BRACKET, "'['")
        if self._accept(TokenKind.RIGHT_BRACKET):
            return ()

        scalars = [self._parse_scalar()]
        while self._accept(TokenKind.COMMA):
            scalars.append(self._parse_scalar())

        self._expect(TokenKind.RIGHT_BRACKET, "',' or ']'")
        return tuple(scalars)

    # Token access

    def _advance(self) -> None:
        self._current = next(self._tokens)

    def _accept(self, kind: TokenKind) -> bool:
        """Consume the current token only if it has the given kind."""
        if self._current.kind is not kind:
            return False

        self._advance()
        return True

    def _expect(self, kind: TokenKind, description: str) -> Token:
        token = self._current
        if token.kind is not kind:
            raise self._unexpected_token(description)

        self._advance()
        return token

    def _unexpected_token(self, expected: str) -> FilterSyntaxError:
        token = self._current
        found = "end of input" if token.kind is TokenKind.END else repr(token.text)
        return FilterSyntaxError(f"Expected {expected}, found {found}", token.position)
