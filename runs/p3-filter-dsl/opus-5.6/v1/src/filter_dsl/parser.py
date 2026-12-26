"""Recursive descent parser for filter expressions.

The boolean grammar rules are generators: a rule yields each sub-rule it needs
and receives that sub-rule's expression back. `_run_rule` keeps the active rules
on an explicit stack, so nesting depth is not bound by Python's call stack.
"""

from collections.abc import Generator
from typing import TypeAlias

from filter_dsl.ast_nodes import (
    BinaryExpr,
    ComparisonExpr,
    Expr,
    FieldRef,
    ListLiteral,
    Literal,
    UnaryExpr,
)
from filter_dsl.errors import ParseError
from filter_dsl.lexer import Token, TokenType, tokenize

_GrammarRule: TypeAlias = Generator["_GrammarRule", Expr, Expr]

_LITERAL_COMPARISON_OPERATORS: dict[TokenType, str] = {
    TokenType.EQ: "==",
    TokenType.NEQ: "!=",
    TokenType.LT: "<",
    TokenType.LTE: "<=",
    TokenType.GT: ">",
    TokenType.GTE: ">=",
    TokenType.CONTAINS: "contains",
}


def parse(source: str) -> Expr:
    """Parse a complete filter expression, raising ParseError on invalid syntax."""
    parser = _Parser(tokenize(source))
    return parser.parse_expression()


def _run_rule(root_rule: _GrammarRule) -> Expr:
    """Run a grammar rule and every sub-rule it yields to completion."""
    active_rules = [root_rule]
    sub_rule = next(root_rule)

    while True:
        active_rules.append(sub_rule)

        try:
            sub_rule = next(sub_rule)
            continue
        except StopIteration as finished:
            parsed_expr: Expr = finished.value
            active_rules.pop()

        # Hand the parsed expression to waiting rules until one needs a new sub-rule.
        while True:
            try:
                sub_rule = active_rules[-1].send(parsed_expr)
                break
            except StopIteration as finished:
                parsed_expr = finished.value
                active_rules.pop()

            if not active_rules:
                return parsed_expr


class _Parser:
    """Consumes one token list from left to right."""

    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._next_index = 0

    def parse_expression(self) -> Expr:
        expression = _run_rule(self._parse_or())
        self._expect(TokenType.EOF, "end of input")
        return expression

    # Boolean rules

    def _parse_or(self) -> _GrammarRule:
        left = yield self._parse_and()

        while self._accept(TokenType.OR):
            right = yield self._parse_and()
            left = BinaryExpr("OR", left, right)

        return left

    def _parse_and(self) -> _GrammarRule:
        left = yield self._parse_not()

        while self._accept(TokenType.AND):
            right = yield self._parse_not()
            left = BinaryExpr("AND", left, right)

        return left

    def _parse_not(self) -> _GrammarRule:
        if self._accept(TokenType.NOT):
            operand = yield self._parse_not()
            return UnaryExpr("NOT", operand)

        if self._accept(TokenType.LPAREN):
            grouped_expr = yield self._parse_or()
            self._expect(TokenType.RPAREN, "')'")
            return grouped_expr

        return self._parse_comparison()

    # Comparison rules

    def _parse_comparison(self) -> ComparisonExpr:
        field = self._parse_field_ref()
        operator_token = self._advance()

        if operator_token.type is TokenType.IN:
            return ComparisonExpr(field, "in", self._parse_list_literal())

        operator = _LITERAL_COMPARISON_OPERATORS.get(operator_token.type)
        if operator is None:
            raise _unexpected_token(operator_token, "a comparison operator")

        return ComparisonExpr(field, operator, self._parse_literal())

    def _parse_field_ref(self) -> FieldRef:
        path = [self._expect(TokenType.IDENT, "a field name").value]

        while self._accept(TokenType.DOT):
            path.append(self._expect(TokenType.IDENT, "a field name").value)

        return FieldRef(tuple(path))

    def _parse_list_literal(self) -> ListLiteral:
        self._expect(TokenType.LBRACKET, "'['")

        if self._accept(TokenType.RBRACKET):
            return ListLiteral(())

        items = [self._parse_literal()]
        while self._accept(TokenType.COMMA):
            items.append(self._parse_literal())

        self._expect(TokenType.RBRACKET, "',' or ']'")
        return ListLiteral(tuple(items))

    def _parse_literal(self) -> Literal:
        token = self._advance()

        match token.type:
            case TokenType.STRING:
                return Literal(token.value)
            case TokenType.NUMBER:
                return Literal(_convert_number(token))
            case TokenType.BOOL:
                return Literal(token.value == "true")
            case TokenType.NULL:
                return Literal(None)
            case _:
                raise _unexpected_token(token, "a literal")

    # Token access

    def _advance(self) -> Token:
        """Consume the next token; the final EOF token is never passed."""
        token = self._tokens[self._next_index]
        if token.type is not TokenType.EOF:
            self._next_index += 1
        return token

    def _accept(self, token_type: TokenType) -> bool:
        """Consume the next token only if it has the given type."""
        if self._tokens[self._next_index].type is not token_type:
            return False

        self._advance()
        return True

    def _expect(self, token_type: TokenType, expected: str) -> Token:
        token = self._advance()
        if token.type is not token_type:
            raise _unexpected_token(token, expected)
        return token


def _convert_number(token: Token) -> int | float:
    if "." in token.value:
        return float(token.value)

    try:
        return int(token.value)
    except ValueError as error:
        # Python caps the number of digits it converts to an int.
        raise ParseError("Integer literal is too long", token.position) from error


def _unexpected_token(token: Token, expected: str) -> ParseError:
    found = "end of input" if token.type is TokenType.EOF else repr(token.value)
    return ParseError(f"Expected {expected}, found {found}", token.position)
