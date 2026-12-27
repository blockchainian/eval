"""Recursive descent parser turning filter source text into an AST."""

from __future__ import annotations

from collections.abc import Generator
from typing import TypeAlias

from .ast_nodes import BinaryExpr, ComparisonExpr, Expr, FieldRef, ListLiteral, Literal, UnaryExpr
from .errors import ParseError
from .lexer import Token, TokenType, tokenize


def parse(source: str) -> Expr:
    """Parse filter source text, raising ParseError at the first offending token."""
    return _FilterParser(tokenize(source)).parse_filter()


# A grammar rule yields each sub-rule it needs, is resumed with the parsed
# expression, and returns its own expression.
_ExprRule: TypeAlias = "Generator[_ExprRule, Expr, Expr]"

_OPERATOR_BY_TOKEN_TYPE: dict[TokenType, str] = {
    TokenType.EQ: "==",
    TokenType.NEQ: "!=",
    TokenType.LT: "<",
    TokenType.LTE: "<=",
    TokenType.GT: ">",
    TokenType.GTE: ">=",
    TokenType.IN: "in",
    TokenType.CONTAINS: "contains",
}


class _FilterParser:
    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._token_index = 0

    def parse_filter(self) -> Expr:
        expr = _run_expr_rule(self._parse_or())
        self._expect(TokenType.EOF, "end of input")
        return expr

    # Boolean rules: mutually recursive, so they run on the explicit rule stack.

    def _parse_or(self) -> _ExprRule:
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
            expr = yield self._parse_or()
            self._expect(TokenType.RPAREN, "')'")
            return expr
        return self._parse_comparison()

    # Comparison rules: bounded depth, so they are plain methods.

    def _parse_comparison(self) -> ComparisonExpr:
        field = self._parse_field_ref()

        operator_token = self._current_token
        operator = _OPERATOR_BY_TOKEN_TYPE.get(operator_token.type)
        if operator is None:
            raise _build_unexpected_token_error(operator_token, "a comparison operator")
        self._token_index += 1

        if operator_token.type is TokenType.IN:
            return ComparisonExpr(field, operator, self._parse_list_literal())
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
        token = self._current_token
        match token.type:
            case TokenType.STRING:
                literal = Literal(token.value)
            case TokenType.NUMBER:
                literal = Literal(_parse_number(token))
            case TokenType.BOOL:
                literal = Literal(token.value == "true")
            case TokenType.NULL:
                literal = Literal(None)
            case _:
                raise _build_unexpected_token_error(token, "a literal")
        self._token_index += 1
        return literal

    # Token access.

    @property
    def _current_token(self) -> Token:
        return self._tokens[self._token_index]

    def _accept(self, token_type: TokenType) -> bool:
        """Consume the current token if it has the given type."""
        is_match = self._current_token.type is token_type
        if is_match:
            self._token_index += 1
        return is_match

    def _expect(self, token_type: TokenType, expected: str) -> Token:
        """Consume and return the current token, which must have the given type."""
        token = self._current_token
        if token.type is not token_type:
            raise _build_unexpected_token_error(token, expected)
        self._token_index += 1
        return token


def _run_expr_rule(rule: _ExprRule) -> Expr:
    """Drive a rule and its sub-rules on a heap-allocated stack, so nesting never uses the call stack."""
    waiting_rules: list[_ExprRule] = []
    parsed_expr: Expr | None = None

    while True:
        try:
            sub_rule = next(rule) if parsed_expr is None else rule.send(parsed_expr)
        except StopIteration as completion:
            parsed_expr = completion.value
            if not waiting_rules:
                return completion.value
            rule = waiting_rules.pop()
        else:
            waiting_rules.append(rule)
            rule = sub_rule
            parsed_expr = None


def _parse_number(token: Token) -> int | float:
    if "." in token.value:
        return float(token.value)
    try:
        return int(token.value)
    except ValueError as error:
        # Python caps int conversion length because its cost is superlinear.
        raise ParseError("Integer literal has too many digits", token.position) from error


def _build_unexpected_token_error(token: Token, expected: str) -> ParseError:
    return ParseError(f"Expected {expected}, found {token.type.value}", token.position)
