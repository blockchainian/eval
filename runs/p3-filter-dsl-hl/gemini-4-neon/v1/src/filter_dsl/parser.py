from __future__ import annotations

from .ast import (
    AndExpr,
    ComparisonExpr,
    ComparisonOp,
    Expr,
    InExpr,
    NotExpr,
    OrExpr,
    ScalarValue,
)
from .errors import FilterSyntaxError
from .lexer import Token, TokenKind, tokenize

_COMPARISON_OPS: dict[TokenKind, ComparisonOp] = {
    TokenKind.EQ: ComparisonOp.EQ,
    TokenKind.NE: ComparisonOp.NE,
    TokenKind.LT: ComparisonOp.LT,
    TokenKind.LE: ComparisonOp.LE,
    TokenKind.GT: ComparisonOp.GT,
    TokenKind.GE: ComparisonOp.GE,
    TokenKind.CONTAINS: ComparisonOp.CONTAINS,
}

_SCALAR_KINDS: frozenset[TokenKind] = frozenset(
    {
        TokenKind.STRING,
        TokenKind.INT,
        TokenKind.FLOAT,
        TokenKind.TRUE,
        TokenKind.FALSE,
        TokenKind.NULL,
    }
)


class _Parser:
    __slots__ = ("_tokens", "_index")

    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    def parse(self) -> Expr:
        if self._peek().kind is TokenKind.EOF:
            raise FilterSyntaxError("Empty filter expression", self._peek().position)
        expr = self._parse_or()
        trailing = self._peek()
        if trailing.kind is not TokenKind.EOF:
            raise FilterSyntaxError(
                f"Unexpected token {trailing.value!r}",
                trailing.position,
            )
        return expr

    def _peek(self) -> Token:
        return self._tokens[self._index]

    def _advance(self) -> Token:
        tok = self._tokens[self._index]
        if tok.kind is not TokenKind.EOF:
            self._index += 1
        return tok

    def _parse_or(self) -> Expr:
        left = self._parse_and()
        while self._peek().kind is TokenKind.OR:
            self._advance()
            right = self._parse_and()
            left = OrExpr(left, right)
        return left

    def _parse_and(self) -> Expr:
        left = self._parse_not()
        while self._peek().kind is TokenKind.AND:
            self._advance()
            right = self._parse_not()
            left = AndExpr(left, right)
        return left

    def _parse_not(self) -> Expr:
        if self._peek().kind is TokenKind.NOT:
            self._advance()
            return NotExpr(self._parse_not())
        return self._parse_primary()

    def _parse_primary(self) -> Expr:
        tok = self._peek()
        if tok.kind is TokenKind.LPAREN:
            self._advance()
            expr = self._parse_or()
            closing = self._peek()
            if closing.kind is not TokenKind.RPAREN:
                raise FilterSyntaxError("Expected ')'", closing.position)
            self._advance()
            return expr
        return self._parse_comparison()

    def _parse_comparison(self) -> Expr:
        path = self._parse_field_path()
        op_tok = self._peek()

        if op_tok.kind is TokenKind.IN:
            self._advance()
            values = self._parse_list_literal()
            return InExpr(path, values)

        cmp_op = _COMPARISON_OPS.get(op_tok.kind)
        if cmp_op is not None:
            self._advance()
            value = self._parse_scalar_literal()
            return ComparisonExpr(path, cmp_op, value)

        raise FilterSyntaxError(
            "Expected comparison operator",
            op_tok.position,
        )

    def _parse_field_path(self) -> tuple[str, ...]:
        first = self._peek()
        if first.kind is not TokenKind.IDENT or not isinstance(first.value, str):
            raise FilterSyntaxError("Expected field identifier", first.position)
        self._advance()
        segments: list[str] = [first.value]

        while self._peek().kind is TokenKind.DOT:
            self._advance()
            seg = self._peek()
            if seg.kind is not TokenKind.IDENT or not isinstance(seg.value, str):
                raise FilterSyntaxError(
                    "Expected field identifier after '.'",
                    seg.position,
                )
            self._advance()
            segments.append(seg.value)

        return tuple(segments)

    def _parse_scalar_literal(self) -> ScalarValue:
        tok = self._peek()
        if tok.kind not in _SCALAR_KINDS:
            raise FilterSyntaxError("Expected scalar literal", tok.position)
        self._advance()
        return tok.value

    def _parse_list_literal(self) -> tuple[ScalarValue, ...]:
        opening = self._peek()
        if opening.kind is not TokenKind.LBRACKET:
            raise FilterSyntaxError("Expected '[' for 'in' list", opening.position)
        self._advance()

        items: list[ScalarValue] = []
        if self._peek().kind is TokenKind.RBRACKET:
            self._advance()
            return ()

        items.append(self._parse_scalar_literal())
        while self._peek().kind is TokenKind.COMMA:
            self._advance()
            items.append(self._parse_scalar_literal())

        closing = self._peek()
        if closing.kind is not TokenKind.RBRACKET:
            raise FilterSyntaxError("Expected ']' or ',' in list", closing.position)
        self._advance()
        return tuple(items)


def parse(source: str) -> Expr:
    """Parse a filter DSL expression into an immutable AST."""
    tokens = tokenize(source)
    return _Parser(tokens).parse()
