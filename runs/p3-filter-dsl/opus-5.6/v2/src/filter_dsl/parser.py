"""Recursive descent parser for the filter DSL."""

from __future__ import annotations

from collections.abc import Generator
from typing import TypeAlias

from .ast_nodes import (
    BinaryExpr,
    ComparisonExpr,
    Expr,
    FieldRef,
    ListLiteral,
    Literal,
    UnaryExpr,
)
from .errors import ParseError
from .lexer import Token, TokenType, tokenize

# A grammar rule that can nest is a generator: it yields the sub-rule it needs,
# receives that sub-rule's expression, and returns its own expression.
_GrammarRule: TypeAlias = Generator["_GrammarRule", Expr, Expr]

_SCALAR_OPERATORS: dict[TokenType, str] = {
    TokenType.EQ: "==",
    TokenType.NEQ: "!=",
    TokenType.LT: "<",
    TokenType.LTE: "<=",
    TokenType.GT: ">",
    TokenType.GTE: ">=",
    TokenType.CONTAINS: "contains",
}


def parse(source: str) -> Expr:
    """Parse source into an expression tree."""
    return _Parser(tokenize(source)).parse_expression()


def _run_grammar_rule(root_rule: _GrammarRule) -> Expr:
    """Run a rule with its active sub-rules in a list.

    Keeping them off the call stack lets nesting go deeper than Python's recursion limit.
    """
    active_rules = [root_rule]
    completed_expr: Expr | None = None

    while active_rules:
        try:
            if completed_expr is None:
                sub_rule = next(active_rules[-1])
            else:
                sub_rule = active_rules[-1].send(completed_expr)
        except StopIteration as finished_rule:
            active_rules.pop()
            completed_expr = finished_rule.value
        else:
            active_rules.append(sub_rule)
            completed_expr = None

    assert completed_expr is not None
    return completed_expr


class _Parser:
    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    def parse_expression(self) -> Expr:
        expr = _run_grammar_rule(self._parse_or())
        self._expect(TokenType.EOF, "end of input")
        return expr

    # Boolean structure

    def _parse_or(self) -> _GrammarRule:
        left = yield self._parse_and()

        while self._current.type is TokenType.OR:
            self._advance()
            right = yield self._parse_and()
            left = BinaryExpr("OR", left, right)

        return left

    def _parse_and(self) -> _GrammarRule:
        left = yield self._parse_not()

        while self._current.type is TokenType.AND:
            self._advance()
            right = yield self._parse_not()
            left = BinaryExpr("AND", left, right)

        return left

    def _parse_not(self) -> _GrammarRule:
        if self._current.type is TokenType.NOT:
            self._advance()
            operand = yield self._parse_not()
            return UnaryExpr("NOT", operand)

        if self._current.type is TokenType.LPAREN:
            self._advance()
            grouped_expr = yield self._parse_or()
            self._expect(TokenType.RPAREN, "')'")
            return grouped_expr

        return self._parse_comparison()

    # Comparisons

    def _parse_comparison(self) -> ComparisonExpr:
        field = self._parse_field_ref()
        operator_token = self._current

        if operator_token.type is TokenType.IN:
            self._advance()
            return ComparisonExpr(field, "in", self._parse_list_literal())

        if operator_token.type in _SCALAR_OPERATORS:
            self._advance()
            operator = _SCALAR_OPERATORS[operator_token.type]
            return ComparisonExpr(field, operator, self._parse_literal())

        raise self._unexpected_token("a comparison operator")

    def _parse_field_ref(self) -> FieldRef:
        path = [self._expect(TokenType.IDENT, "a field name").value]

        while self._current.type is TokenType.DOT:
            self._advance()
            path.append(self._expect(TokenType.IDENT, "a field name").value)

        return FieldRef(tuple(path))

    def _parse_list_literal(self) -> ListLiteral:
        self._expect(TokenType.LBRACKET, "'['")
        if self._current.type is TokenType.RBRACKET:
            self._advance()
            return ListLiteral(())

        items = [self._parse_literal()]
        while self._current.type is TokenType.COMMA:
            self._advance()
            items.append(self._parse_literal())

        self._expect(TokenType.RBRACKET, "',' or ']'")
        return ListLiteral(tuple(items))

    def _parse_literal(self) -> Literal:
        token = self._current

        if token.type is TokenType.STRING:
            literal = Literal(token.value)
        elif token.type is TokenType.NUMBER:
            literal = Literal(_convert_number(token))
        elif token.type is TokenType.BOOL:
            literal = Literal(token.value == "true")
        elif token.type is TokenType.NULL:
            literal = Literal(None)
        else:
            raise self._unexpected_token("a literal value")

        self._advance()
        return literal

    # Token access

    @property
    def _current(self) -> Token:
        return self._tokens[self._index]

    def _advance(self) -> None:
        self._index += 1

    def _expect(self, token_type: TokenType, description: str) -> Token:
        token = self._current
        if token.type is not token_type:
            raise self._unexpected_token(description)

        # EOF stays current because there is no token after it.
        if token_type is not TokenType.EOF:
            self._advance()
        return token

    def _unexpected_token(self, expected: str) -> ParseError:
        token = self._current
        if token.type is TokenType.EOF:
            found = "end of input"
        else:
            found = repr(token.value)
        return ParseError(f"Expected {expected}, found {found}", token.position)


def _convert_number(token: Token) -> int | float:
    if "." in token.value:
        return float(token.value)

    try:
        return int(token.value)
    except ValueError as error:
        # Python limits how many digits int() accepts.
        raise ParseError("Integer literal has too many digits", token.position) from error
