"""Recursive-descent parser that turns filter text into a predicate.

    disjunction := conjunction (OR conjunction)*
    conjunction := negation (AND negation)*
    negation    := NOT negation | primary
    primary     := "(" disjunction ")" | comparison
    comparison  := field operator literal
                 | field IN "[" (literal ("," literal)*)? "]"
    field       := identifier ("." identifier)*
"""

import operator
from collections.abc import Callable
from typing import Any

from .errors import FilterSyntaxError
from .lexer import Token, TokenKind, iterate_tokens
from .predicates import (
    Conjunction,
    Containment,
    Disjunction,
    Equality,
    FieldPath,
    Membership,
    Negation,
    Ordering,
    Predicate,
    Scalar,
)

_ORDERING_OPERATORS: dict[TokenKind, Callable[[Any, Any], bool]] = {
    TokenKind.LESS: operator.lt,
    TokenKind.LESS_OR_EQUAL: operator.le,
    TokenKind.GREATER: operator.gt,
    TokenKind.GREATER_OR_EQUAL: operator.ge,
}


def parse_expression(source: str) -> Predicate:
    """Parse a whole expression, raising FilterSyntaxError when it is invalid."""
    return _Parser(source).parse()


class _Parser:
    def __init__(self, source: str) -> None:
        self._tokens = iterate_tokens(source)
        self._current = next(self._tokens)

    def parse(self) -> Predicate:
        predicate = self._parse_disjunction()
        self._expect(TokenKind.END, "'AND', 'OR' or end of input")
        return predicate

    # Boolean logic

    def _parse_disjunction(self) -> Predicate:
        operands = [self._parse_conjunction()]
        while self._current.kind is TokenKind.OR:
            self._advance()
            operands.append(self._parse_conjunction())

        if len(operands) == 1:
            return operands[0]
        return Disjunction(tuple(operands))

    def _parse_conjunction(self) -> Predicate:
        operands = [self._parse_negation()]
        while self._current.kind is TokenKind.AND:
            self._advance()
            operands.append(self._parse_negation())

        if len(operands) == 1:
            return operands[0]
        return Conjunction(tuple(operands))

    def _parse_negation(self) -> Predicate:
        if self._current.kind is TokenKind.NOT:
            self._advance()
            return Negation(self._parse_negation())
        return self._parse_primary()

    def _parse_primary(self) -> Predicate:
        if self._current.kind is TokenKind.LEFT_PARENTHESIS:
            self._advance()
            predicate = self._parse_disjunction()
            self._expect(TokenKind.RIGHT_PARENTHESIS, "')'")
            self._advance()
            return predicate
        return self._parse_comparison()

    # Comparisons

    def _parse_comparison(self) -> Predicate:
        field = self._parse_field_path()
        operator_token = self._current

        if operator_token.kind is TokenKind.EQUAL:
            self._advance()
            return Equality(field, self._parse_literal())

        if operator_token.kind is TokenKind.NOT_EQUAL:
            self._advance()
            return Negation(Equality(field, self._parse_literal()))

        if operator_token.kind in _ORDERING_OPERATORS:
            self._advance()
            compare = _ORDERING_OPERATORS[operator_token.kind]
            return Ordering(field, operator_token.text, compare, self._parse_literal())

        if operator_token.kind is TokenKind.CONTAINS:
            self._advance()
            return Containment(field, self._parse_literal())

        if operator_token.kind is TokenKind.IN:
            self._advance()
            return Membership(field, self._parse_literal_list())

        raise self._create_unexpected_token_error("a comparison operator")

    def _parse_field_path(self) -> FieldPath:
        names = [self._parse_identifier()]
        while self._current.kind is TokenKind.DOT:
            self._advance()
            names.append(self._parse_identifier())
        return FieldPath(tuple(names))

    def _parse_identifier(self) -> str:
        identifier = self._expect(TokenKind.IDENTIFIER, "a field name")
        self._advance()
        return identifier.text

    def _parse_literal(self) -> Scalar:
        literal_token = self._expect(TokenKind.LITERAL, "a literal")
        self._advance()
        return literal_token.literal

    def _parse_literal_list(self) -> tuple[Scalar, ...]:
        self._expect(TokenKind.LEFT_BRACKET, "'['")
        self._advance()

        if self._current.kind is TokenKind.RIGHT_BRACKET:
            self._advance()
            return ()

        literals = [self._parse_literal()]
        while self._current.kind is TokenKind.COMMA:
            self._advance()
            literals.append(self._parse_literal())

        self._expect(TokenKind.RIGHT_BRACKET, "',' or ']'")
        self._advance()
        return tuple(literals)

    # Token access

    def _advance(self) -> None:
        self._current = next(self._tokens)

    def _expect(self, kind: TokenKind, description: str) -> Token:
        """Return the current token, or raise when it is of another kind."""
        if self._current.kind is not kind:
            raise self._create_unexpected_token_error(description)
        return self._current

    def _create_unexpected_token_error(self, expected: str) -> FilterSyntaxError:
        found = self._current.text or "end of input"
        return FilterSyntaxError(f"expected {expected}, found {found}", self._current.offset)
