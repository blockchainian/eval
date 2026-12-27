"""Recursive descent parser for the filter DSL.

Rules that can nest are generators: a rule yields the sub-rule it descends into and
is resumed with the parsed expression. ``_run_grammar_rule`` keeps the suspended rules
on an explicit stack, so nesting depth is not bounded by Python's call depth.
"""

from __future__ import annotations

from collections.abc import Generator
from decimal import Decimal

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

_GrammarRule = Generator["_GrammarRule", Expr, Expr]

_SCALAR_OPERATOR_BY_TOKEN_TYPE: dict[TokenType, str] = {
    TokenType.EQ: "==",
    TokenType.NEQ: "!=",
    TokenType.LT: "<",
    TokenType.LTE: "<=",
    TokenType.GT: ">",
    TokenType.GTE: ">=",
    TokenType.CONTAINS: "contains",
}


def parse(source: str) -> Expr:
    """Parse filter source text into an AST.

    Raises LexError for invalid tokens and ParseError for invalid syntax.
    """
    filter_parser = _FilterParser(tokenize(source))
    return filter_parser.parse_filter()


class _FilterParser:
    """Consumes a token list that ends with an EOF token."""

    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._token_index = 0

    def parse_filter(self) -> Expr:
        expr = _run_grammar_rule(self._parse_or_expr())
        self._expect_token(TokenType.EOF, "end of input")
        return expr

    # Nestable rules

    def _parse_or_expr(self) -> _GrammarRule:
        left = yield self._parse_and_expr()

        while self._accept_token(TokenType.OR):
            right = yield self._parse_and_expr()
            left = BinaryExpr("OR", left, right)

        return left

    def _parse_and_expr(self) -> _GrammarRule:
        left = yield self._parse_not_expr()

        while self._accept_token(TokenType.AND):
            right = yield self._parse_not_expr()
            left = BinaryExpr("AND", left, right)

        return left

    def _parse_not_expr(self) -> _GrammarRule:
        if self._accept_token(TokenType.NOT):
            operand = yield self._parse_not_expr()
            return UnaryExpr("NOT", operand)

        return (yield self._parse_primary())

    def _parse_primary(self) -> _GrammarRule:
        if self._accept_token(TokenType.LPAREN):
            expr = yield self._parse_or_expr()
            self._expect_token(TokenType.RPAREN, "')'")
            return expr

        return self._parse_comparison()

    # Flat rules

    def _parse_comparison(self) -> ComparisonExpr:
        field = self._parse_field_ref()

        if self._accept_token(TokenType.IN):
            return ComparisonExpr(field, "in", self._parse_list_literal())

        operator = _SCALAR_OPERATOR_BY_TOKEN_TYPE.get(self._current_token.type)
        if operator is None:
            raise self._build_unexpected_token_error("a comparison operator")
        self._advance_token()

        return ComparisonExpr(field, operator, self._parse_literal())

    def _parse_field_ref(self) -> FieldRef:
        path = [self._expect_token(TokenType.IDENT, "a field name").value]

        while self._accept_token(TokenType.DOT):
            path.append(self._expect_token(TokenType.IDENT, "a field name").value)

        return FieldRef(tuple(path))

    def _parse_list_literal(self) -> ListLiteral:
        self._expect_token(TokenType.LBRACKET, "'['")
        if self._accept_token(TokenType.RBRACKET):
            return ListLiteral(())

        items = [self._parse_literal()]
        while self._accept_token(TokenType.COMMA):
            items.append(self._parse_literal())

        self._expect_token(TokenType.RBRACKET, "',' or ']'")
        return ListLiteral(tuple(items))

    def _parse_literal(self) -> Literal:
        token = self._current_token

        match token.type:
            case TokenType.STRING:
                literal = Literal(token.value)
            case TokenType.NUMBER:
                literal = Literal(_convert_number(token.value))
            case TokenType.BOOL:
                literal = Literal(token.value == "true")
            case TokenType.NULL:
                literal = Literal(None)
            case _:
                raise self._build_unexpected_token_error("a literal")

        self._advance_token()
        return literal

    # Token access

    @property
    def _current_token(self) -> Token:
        return self._tokens[self._token_index]

    def _advance_token(self) -> None:
        self._token_index += 1

    def _accept_token(self, token_type: TokenType) -> bool:
        """Consume the current token only if it has the given type."""
        if self._current_token.type is not token_type:
            return False

        self._advance_token()
        return True

    def _expect_token(self, token_type: TokenType, expected_description: str) -> Token:
        token = self._current_token
        if not self._accept_token(token_type):
            raise self._build_unexpected_token_error(expected_description)

        return token

    def _build_unexpected_token_error(self, expected_description: str) -> ParseError:
        token = self._current_token
        found_description = (
            "end of input" if token.type is TokenType.EOF else f"{token.type.value} {token.value!r}"
        )
        return ParseError(
            f"Expected {expected_description}, found {found_description}", token.position
        )


def _run_grammar_rule(root_rule: _GrammarRule) -> Expr:
    """Run a rule and every sub-rule it yields, returning the root rule's expression."""
    suspended_rules: list[_GrammarRule] = []
    active_rule = root_rule
    parsed_expr: Expr | None = None

    while True:
        try:
            sub_rule = active_rule.send(parsed_expr)
        except StopIteration as completed_rule:
            parsed_expr = completed_rule.value
            if not suspended_rules:
                return parsed_expr
            active_rule = suspended_rules.pop()
        else:
            suspended_rules.append(active_rule)
            active_rule = sub_rule
            parsed_expr = None


def _convert_number(number_text: str) -> int | float:
    if "." in number_text:
        return float(number_text)

    # int(str) rejects text above the interpreter's digit limit; Decimal does not.
    return int(Decimal(number_text))
