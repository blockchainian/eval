"""Recursive descent parser for the query filter DSL."""

from __future__ import annotations

from dataclasses import dataclass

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


_LITERAL_COMPARISON_OPERATORS: dict[TokenType, str] = {
    TokenType.EQ: "==",
    TokenType.NEQ: "!=",
    TokenType.LT: "<",
    TokenType.LTE: "<=",
    TokenType.GT: ">",
    TokenType.GTE: ">=",
    TokenType.CONTAINS: "contains",
}


@dataclass
class _GroupFrame:
    """Explicit parser frame so arbitrarily deep nesting never overflows the stack."""

    or_left: Expr | None = None
    and_left: Expr | None = None
    not_count: int = 0
    is_parenthesized: bool = False


class _Parser:
    """Parses a token stream into an immutable filter DSL AST."""

    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    def parse_expression(self) -> Expr:
        expr = self._parse_or_expr()
        trailing_token = self._current_token()
        if trailing_token.type is not TokenType.EOF:
            raise ParseError(
                f"Unexpected trailing token {trailing_token.value!r}",
                trailing_token.position,
            )
        return expr

    def _current_token(self) -> Token:
        return self._tokens[self._index]

    def _advance(self) -> Token:
        token = self._tokens[self._index]
        self._index += 1
        return token

    def _expect(self, expected_type: TokenType, description: str) -> Token:
        token = self._current_token()
        if token.type is not expected_type:
            raise ParseError(
                f"Expected {description}, got {token.type.value}",
                token.position,
            )
        self._index += 1
        return token

    def _parse_or_expr(self) -> Expr:
        """Parse or_expr / and_expr / not_expr / parenthesized primary iteratively."""
        frames: list[_GroupFrame] = [_GroupFrame()]

        while True:
            active_frame = frames[-1]

            # Consume any leading NOT operators for the upcoming primary
            while self._current_token().type is TokenType.NOT:
                self._advance()
                active_frame.not_count += 1

            # Descend into a parenthesized subexpression without growing call depth
            if self._current_token().type is TokenType.LPAREN:
                self._advance()
                frames.append(_GroupFrame(is_parenthesized=True))
                continue

            completed_expr: Expr = self._parse_comparison()

            # Reduce completed expression through NOT, AND, OR, and enclosing parens
            while True:
                active_frame = frames[-1]

                while active_frame.not_count > 0:
                    completed_expr = UnaryExpr(operator="NOT", operand=completed_expr)
                    active_frame.not_count -= 1

                if active_frame.and_left is not None:
                    completed_expr = BinaryExpr(
                        operator="AND",
                        left=active_frame.and_left,
                        right=completed_expr,
                    )
                    active_frame.and_left = None

                if self._current_token().type is TokenType.AND:
                    self._advance()
                    active_frame.and_left = completed_expr
                    break

                if active_frame.or_left is not None:
                    completed_expr = BinaryExpr(
                        operator="OR",
                        left=active_frame.or_left,
                        right=completed_expr,
                    )
                    active_frame.or_left = None

                if self._current_token().type is TokenType.OR:
                    self._advance()
                    active_frame.or_left = completed_expr
                    break

                if active_frame.is_parenthesized:
                    self._expect(TokenType.RPAREN, "')'")
                    frames.pop()
                    continue

                return completed_expr

    def _parse_comparison(self) -> ComparisonExpr:
        field_ref = self._parse_field_ref()
        operator_token = self._current_token()

        if operator_token.type is TokenType.IN:
            self._advance()
            rhs_list = self._parse_list_literal()
            return ComparisonExpr(field=field_ref, operator="in", value=rhs_list)

        normalized_operator = _LITERAL_COMPARISON_OPERATORS.get(operator_token.type)
        if normalized_operator is None:
            raise ParseError(
                f"Expected comparison operator, got {operator_token.type.value}",
                operator_token.position,
            )

        self._advance()
        rhs_literal = self._parse_literal()
        return ComparisonExpr(
            field=field_ref,
            operator=normalized_operator,
            value=rhs_literal,
        )

    def _parse_field_ref(self) -> FieldRef:
        first_segment = self._expect(TokenType.IDENT, "field identifier")
        segments: list[str] = [first_segment.value]

        while self._current_token().type is TokenType.DOT:
            self._advance()
            next_segment = self._expect(TokenType.IDENT, "field identifier after '.'")
            segments.append(next_segment.value)

        return FieldRef(path=tuple(segments))

    def _parse_literal(self) -> Literal:
        token = self._current_token()

        if token.type is TokenType.STRING:
            self._advance()
            return Literal(value=token.value)

        if token.type is TokenType.NUMBER:
            self._advance()
            numeric_value: int | float = (
                float(token.value) if "." in token.value else int(token.value)
            )
            return Literal(value=numeric_value)

        if token.type is TokenType.BOOL:
            self._advance()
            return Literal(value=(token.value == "true"))

        if token.type is TokenType.NULL:
            self._advance()
            return Literal(value=None)

        raise ParseError(
            f"Expected literal value, got {token.type.value}",
            token.position,
        )

    def _parse_list_literal(self) -> ListLiteral:
        self._expect(TokenType.LBRACKET, "'['")
        literals: list[Literal] = []

        if self._current_token().type is TokenType.RBRACKET:
            self._advance()
            return ListLiteral(items=())

        literals.append(self._parse_literal())

        while self._current_token().type is TokenType.COMMA:
            self._advance()
            literals.append(self._parse_literal())

        self._expect(TokenType.RBRACKET, "']'")
        return ListLiteral(items=tuple(literals))


def parse(source: str) -> Expr:
    """Lex and parse a filter DSL query string into an AST expression."""
    tokens = tokenize(source)
    return _Parser(tokens).parse_expression()
