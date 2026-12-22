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

_COMPARISON_OPERATORS: dict[TokenType, str] = {
    TokenType.EQ: "==",
    TokenType.NEQ: "!=",
    TokenType.LT: "<",
    TokenType.LTE: "<=",
    TokenType.GT: ">",
    TokenType.GTE: ">=",
    TokenType.IN: "in",
    TokenType.CONTAINS: "contains",
}


@dataclass
class _ParseFrame:
    expect_rparen: bool
    or_left: Expr | None = None
    and_left: Expr | None = None
    not_count: int = 0


class _Parser:
    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    def _current(self) -> Token:
        return self._tokens[self._index]

    def _advance(self) -> Token:
        token = self._tokens[self._index]
        if self._index + 1 < len(self._tokens):
            self._index += 1
        return token

    def _expect(self, expected_type: TokenType, description: str) -> Token:
        token = self._current()
        if token.type is not expected_type:
            raise ParseError(f"Expected {description}, got {token.type.value}", token.position)
        return self._advance()

    def parse(self) -> Expr:
        expr = self._parse_or_expr()
        eof_token = self._current()
        if eof_token.type is not TokenType.EOF:
            raise ParseError(f"Unexpected trailing token {eof_token.value!r}", eof_token.position)
        return expr

    def _parse_or_expr(self) -> Expr:
        frames: list[_ParseFrame] = [_ParseFrame(expect_rparen=False)]

        while True:
            frame = frames[-1]

            # Parse leading NOT prefix operators for the current not_expr.
            while self._current().type is TokenType.NOT:
                self._advance()
                frame.not_count += 1

            # Handle parenthesized sub-expression without deepening Python call stack.
            if self._current().type is TokenType.LPAREN:
                self._advance()
                frames.append(_ParseFrame(expect_rparen=True))
                continue

            node: Expr = self._parse_comparison()

            # Unwind NOT, AND, OR, and closing parentheses for the completed primary.
            while True:
                frame = frames[-1]

                while frame.not_count > 0:
                    node = UnaryExpr(operator="NOT", operand=node)
                    frame.not_count -= 1

                if frame.and_left is not None:
                    node = BinaryExpr(operator="AND", left=frame.and_left, right=node)
                    frame.and_left = None

                if self._current().type is TokenType.AND:
                    self._advance()
                    frame.and_left = node
                    break

                if frame.or_left is not None:
                    node = BinaryExpr(operator="OR", left=frame.or_left, right=node)
                    frame.or_left = None

                if self._current().type is TokenType.OR:
                    self._advance()
                    frame.or_left = node
                    break

                if frame.expect_rparen:
                    self._expect(TokenType.RPAREN, "')'")
                    frames.pop()
                    continue

                return node

    def _parse_comparison(self) -> ComparisonExpr:
        field = self._parse_field_ref()
        op_token = self._current()
        operator = _COMPARISON_OPERATORS.get(op_token.type)
        if operator is None:
            raise ParseError(
                f"Expected comparison operator, got {op_token.type.value}",
                op_token.position,
            )
        self._advance()

        rhs: Literal | ListLiteral
        if op_token.type is TokenType.IN:
            rhs = self._parse_list_literal()
        else:
            rhs = self._parse_literal()

        return ComparisonExpr(field=field, operator=operator, value=rhs)

    def _parse_field_ref(self) -> FieldRef:
        first = self._expect(TokenType.IDENT, "field identifier")
        segments: list[str] = [first.value]

        while self._current().type is TokenType.DOT:
            self._advance()
            segment = self._expect(TokenType.IDENT, "field identifier after '.'")
            segments.append(segment.value)

        return FieldRef(path=tuple(segments))

    def _parse_literal(self) -> Literal:
        token = self._current()

        if token.type is TokenType.STRING:
            self._advance()
            return Literal(value=token.value)

        if token.type is TokenType.NUMBER:
            self._advance()
            parsed_num: int | float = float(token.value) if "." in token.value else int(token.value)
            return Literal(value=parsed_num)

        if token.type is TokenType.BOOL:
            self._advance()
            return Literal(value=(token.value == "true"))

        if token.type is TokenType.NULL:
            self._advance()
            return Literal(value=None)

        raise ParseError(f"Expected literal value, got {token.type.value}", token.position)

    def _parse_list_literal(self) -> ListLiteral:
        self._expect(TokenType.LBRACKET, "'['")
        items: list[Literal] = []

        if self._current().type is not TokenType.RBRACKET:
            items.append(self._parse_literal())
            while self._current().type is TokenType.COMMA:
                self._advance()
                items.append(self._parse_literal())

        self._expect(TokenType.RBRACKET, "']'")
        return ListLiteral(items=tuple(items))


def parse(source: str) -> Expr:
    """Parse filter DSL source text into an immutable AST expression."""
    tokens = tokenize(source)
    return _Parser(tokens).parse()
