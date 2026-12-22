"""Recursive descent parser for the filter DSL."""

from __future__ import annotations

from collections.abc import Generator
from typing import Any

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

# A grammar rule that can nest without bound. It yields each sub-rule it needs,
# is sent back the parsed sub-expression, and returns its own expression.
_ExprRule = Generator["_ExprRule", Expr, Expr]

_SCALAR_OPERATORS = {
    TokenType.EQ: "==",
    TokenType.NEQ: "!=",
    TokenType.LT: "<",
    TokenType.LTE: "<=",
    TokenType.GT: ">",
    TokenType.GTE: ">=",
    TokenType.CONTAINS: "contains",
}


def parse(source: str) -> Expr:
    """Parse ``source`` into an AST, raising LexError or ParseError if invalid."""
    parser = _Parser(tokenize(source))
    expr = _run_rule(parser.parse_or())
    parser.expect(TokenType.EOF, "end of input")
    return expr


def _run_rule(root_rule: _ExprRule) -> Expr:
    """Run a rule and its sub-rules on an explicit stack.

    Keeping active rules off the Python call stack means nesting depth is
    limited by memory only, never by the interpreter's recursion limit.
    """
    active_rules = [root_rule]
    # An Expr, or None when the rule on top has not started: send() requires it.
    parsed_expr: Any = None

    while active_rules:
        try:
            sub_rule = active_rules[-1].send(parsed_expr)
        except StopIteration as finished:
            active_rules.pop()
            parsed_expr = finished.value
        else:
            active_rules.append(sub_rule)
            parsed_expr = None

    return parsed_expr


class _Parser:
    """Token cursor with one method per grammar rule."""

    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    # Boolean expressions

    def parse_or(self) -> _ExprRule:
        left = yield self._parse_and()
        while self._accept(TokenType.OR):
            right = yield self._parse_and()
            left = BinaryExpr("OR", left, right)
        return left

    def _parse_and(self) -> _ExprRule:
        left = yield self._parse_not()
        while self._accept(TokenType.AND):
            right = yield self._parse_not()
            left = BinaryExpr("AND", left, right)
        return left

    def _parse_not(self) -> _ExprRule:
        if self._accept(TokenType.NOT):
            operand = yield self._parse_not()
            return UnaryExpr("NOT", operand)
        return (yield self._parse_primary())

    def _parse_primary(self) -> _ExprRule:
        if self._accept(TokenType.LPAREN):
            expr = yield self.parse_or()
            self.expect(TokenType.RPAREN, "')'")
            return expr
        return self._parse_comparison()

    # Comparisons

    def _parse_comparison(self) -> ComparisonExpr:
        field = self._parse_field_ref()

        if self._accept(TokenType.IN):
            return ComparisonExpr(field, "in", self._parse_list())

        operator_token = self._current
        if operator_token.type not in _SCALAR_OPERATORS:
            raise _unexpected_token(operator_token, "a comparison operator")
        self._advance()

        operator = _SCALAR_OPERATORS[operator_token.type]
        return ComparisonExpr(field, operator, self._parse_literal())

    def _parse_field_ref(self) -> FieldRef:
        path = [self.expect(TokenType.IDENT, "a field name").value]
        while self._accept(TokenType.DOT):
            path.append(self.expect(TokenType.IDENT, "a field name").value)
        return FieldRef(tuple(path))

    def _parse_list(self) -> ListLiteral:
        self.expect(TokenType.LBRACKET, "'['")
        if self._accept(TokenType.RBRACKET):
            return ListLiteral(())

        items = [self._parse_literal()]
        while self._accept(TokenType.COMMA):
            items.append(self._parse_literal())

        self.expect(TokenType.RBRACKET, "',' or ']'")
        return ListLiteral(tuple(items))

    def _parse_literal(self) -> Literal:
        token = self._current
        match token.type:
            case TokenType.STRING:
                literal = Literal(token.value)
            case TokenType.NUMBER:
                literal = Literal(_convert_number(token))
            case TokenType.BOOL:
                literal = Literal(token.value == "true")
            case TokenType.NULL:
                literal = Literal(None)
            case _:
                raise _unexpected_token(token, "a literal")

        self._advance()
        return literal

    # Token cursor

    @property
    def _current(self) -> Token:
        return self._tokens[self._index]

    def _advance(self) -> None:
        self._index += 1

    def _accept(self, token_type: TokenType) -> bool:
        """Consume the current token if it has the given type."""
        if self._current.type is not token_type:
            return False
        self._advance()
        return True

    def expect(self, token_type: TokenType, description: str) -> Token:
        """Consume and return the current token, which must have the given type."""
        token = self._current
        if token.type is not token_type:
            raise _unexpected_token(token, description)
        self._advance()
        return token


def _convert_number(token: Token) -> int | float:
    if "." in token.value:
        return float(token.value)

    try:
        return int(token.value)
    except ValueError as error:
        # Python caps the number of digits it converts to an int.
        raise ParseError("Integer literal has too many digits", token.position) from error


def _unexpected_token(token: Token, expected: str) -> ParseError:
    if token.type is TokenType.EOF:
        found = "end of input"
    else:
        found = f"{token.type.value} {token.value!r}"
    return ParseError(f"Expected {expected}, found {found}", token.position)
