from __future__ import annotations

from dataclasses import dataclass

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

_SCALAR_COMPARISON_OPERATORS: dict[TokenType, str] = {
    TokenType.EQ: "==",
    TokenType.NEQ: "!=",
    TokenType.LT: "<",
    TokenType.LTE: "<=",
    TokenType.GT: ">",
    TokenType.GTE: ">=",
    TokenType.CONTAINS: "contains",
}


@dataclass
class _ExprFrame:
    """Explicit stack frame for iterative boolean and parenthesized expression parsing."""

    is_parenthesized: bool
    not_count: int = 0
    and_left: Expr | None = None
    or_left: Expr | None = None


class _Parser:
    """Iterative-expression recursive-descent parser for the query filter DSL."""

    def __init__(self, tokens: list[Token]) -> None:
        self._tokens: list[Token] = tokens
        self._index: int = 0

    def parse_root(self) -> Expr:
        expression = self._parse_expression()

        trailing_token = self._current_token()
        if trailing_token.type != TokenType.EOF:
            raise ParseError(
                f"Unexpected token {trailing_token.type.value}",
                trailing_token.position,
            )

        return expression

    def _current_token(self) -> Token:
        return self._tokens[self._index]

    def _advance(self) -> Token:
        token = self._tokens[self._index]
        if self._index < len(self._tokens) - 1:
            self._index += 1
        return token

    def _expect(self, expected_type: TokenType, error_message: str) -> Token:
        token = self._current_token()
        if token.type != expected_type:
            raise ParseError(
                f"{error_message}, got {token.type.value}",
                token.position,
            )
        return self._advance()

    def _parse_expression(self) -> Expr:
        frames: list[_ExprFrame] = [_ExprFrame(is_parenthesized=False)]

        while True:
            # Prefix phase: consume chained NOT operators and opening parentheses.
            while True:
                token = self._current_token()
                if token.type == TokenType.NOT:
                    self._advance()
                    frames[-1].not_count += 1
                elif token.type == TokenType.LPAREN:
                    self._advance()
                    frames.append(_ExprFrame(is_parenthesized=True))
                else:
                    break

            current_expr: Expr = self._parse_comparison()

            # Reduction phase: fold NOT, AND, OR, and closing parentheses iteratively.
            while True:
                frame = frames[-1]

                for _ in range(frame.not_count):
                    current_expr = UnaryExpr(operator="NOT", operand=current_expr)
                frame.not_count = 0

                if frame.and_left is not None:
                    current_expr = BinaryExpr(
                        operator="AND",
                        left=frame.and_left,
                        right=current_expr,
                    )
                    frame.and_left = None

                if self._current_token().type == TokenType.AND:
                    self._advance()
                    frame.and_left = current_expr
                    break

                if frame.or_left is not None:
                    current_expr = BinaryExpr(
                        operator="OR",
                        left=frame.or_left,
                        right=current_expr,
                    )
                    frame.or_left = None

                if self._current_token().type == TokenType.OR:
                    self._advance()
                    frame.or_left = current_expr
                    break

                if frame.is_parenthesized:
                    self._expect(TokenType.RPAREN, "Expected ')'")
                    frames.pop()
                    continue

                return current_expr

    def _parse_comparison(self) -> ComparisonExpr:
        field = self._parse_field_ref()
        operator_token = self._current_token()

        if operator_token.type == TokenType.IN:
            self._advance()
            list_value = self._parse_list_literal()
            return ComparisonExpr(field=field, operator="in", value=list_value)

        scalar_operator = _SCALAR_COMPARISON_OPERATORS.get(operator_token.type)
        if scalar_operator is not None:
            self._advance()
            scalar_value = self._parse_literal()
            return ComparisonExpr(
                field=field,
                operator=scalar_operator,
                value=scalar_value,
            )

        raise ParseError(
            f"Expected comparison operator, got {operator_token.type.value}",
            operator_token.position,
        )

    def _parse_field_ref(self) -> FieldRef:
        first_segment = self._expect(TokenType.IDENT, "Expected field name")
        segments: list[str] = [first_segment.value]

        while self._current_token().type == TokenType.DOT:
            self._advance()
            next_segment = self._expect(TokenType.IDENT, "Expected field name after '.'")
            segments.append(next_segment.value)

        return FieldRef(path=tuple(segments))

    def _parse_literal(self) -> Literal:
        token = self._current_token()

        if token.type == TokenType.STRING:
            self._advance()
            return Literal(value=token.value)

        if token.type == TokenType.NUMBER:
            self._advance()
            numeric_value: int | float = (
                float(token.value) if "." in token.value else int(token.value)
            )
            return Literal(value=numeric_value)

        if token.type == TokenType.BOOL:
            self._advance()
            return Literal(value=token.value == "true")

        if token.type == TokenType.NULL:
            self._advance()
            return Literal(value=None)

        raise ParseError(
            f"Expected literal value, got {token.type.value}",
            token.position,
        )

    def _parse_list_literal(self) -> ListLiteral:
        self._expect(TokenType.LBRACKET, "Expected '['")
        items: list[Literal] = []

        if self._current_token().type != TokenType.RBRACKET:
            items.append(self._parse_literal())
            while self._current_token().type == TokenType.COMMA:
                self._advance()
                items.append(self._parse_literal())

        self._expect(TokenType.RBRACKET, "Expected ']'")
        return ListLiteral(items=tuple(items))


def parse(source: str) -> Expr:
    """Lex and parse a filter DSL query string into an immutable AST."""
    tokens = tokenize(source)
    return _Parser(tokens).parse_root()
