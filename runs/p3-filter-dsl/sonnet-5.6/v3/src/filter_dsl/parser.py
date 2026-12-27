"""Recursive descent parser turning filter source text into an AST."""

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

MAX_PAREN_DEPTH = 100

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


def parse(source: str) -> Expr:
    """Parse a filter expression, raising LexError or ParseError on bad input."""
    parser = _FilterParser(tokenize(source))
    filter_expr = parser.parse_or_expr()
    parser.expect_token(TokenType.EOF, "Unexpected token after expression")
    return filter_expr


class _FilterParser:
    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._token_index = 0
        self._paren_depth = 0

    def parse_or_expr(self) -> Expr:
        or_expr = self._parse_and_expr()
        while self._consume_token_if(TokenType.OR):
            or_expr = BinaryExpr("OR", or_expr, self._parse_and_expr())
        return or_expr

    def expect_token(self, token_type: TokenType, error_message: str) -> Token:
        token = self._consume_token_if(token_type)
        if token is None:
            offending_position = self._tokens[self._token_index].position
            raise ParseError(error_message, offending_position)
        return token

    def _consume_token_if(self, token_type: TokenType) -> Token | None:
        token = self._tokens[self._token_index]
        if token.type is not token_type:
            return None
        self._token_index += 1
        return token

    def _parse_and_expr(self) -> Expr:
        and_expr = self._parse_not_expr()
        while self._consume_token_if(TokenType.AND):
            and_expr = BinaryExpr("AND", and_expr, self._parse_not_expr())
        return and_expr

    def _parse_not_expr(self) -> Expr:
        # Count NOTs in a loop so that long chains do not recurse.
        not_count = 0
        while self._consume_token_if(TokenType.NOT):
            not_count += 1

        not_expr = self._parse_primary()
        for _ in range(not_count):
            not_expr = UnaryExpr("NOT", not_expr)
        return not_expr

    def _parse_primary(self) -> Expr:
        open_paren = self._consume_token_if(TokenType.LPAREN)
        if open_paren is None:
            return self._parse_comparison()

        if self._paren_depth == MAX_PAREN_DEPTH:
            raise ParseError("Parentheses nested too deeply", open_paren.position)
        self._paren_depth += 1
        grouped_expr = self.parse_or_expr()
        self.expect_token(TokenType.RPAREN, "Expected ')'")
        self._paren_depth -= 1
        return grouped_expr

    def _parse_comparison(self) -> ComparisonExpr:
        # Field path
        path_segments = [self.expect_token(TokenType.IDENT, "Expected field name").value]
        while self._consume_token_if(TokenType.DOT):
            segment_token = self.expect_token(
                TokenType.IDENT, "Expected field name after '.'"
            )
            path_segments.append(segment_token.value)
        field_ref = FieldRef(tuple(path_segments))

        # Operator
        operator_token = self._tokens[self._token_index]
        operator = _OPERATOR_BY_TOKEN_TYPE.get(operator_token.type)
        if operator is None:
            raise ParseError("Expected comparison operator", operator_token.position)
        self._token_index += 1

        # Right-hand side
        rhs = self._parse_list_literal() if operator == "in" else self._parse_literal()
        return ComparisonExpr(field_ref, operator, rhs)

    def _parse_list_literal(self) -> ListLiteral:
        self.expect_token(TokenType.LBRACKET, "Expected '[' after 'in'")
        if self._consume_token_if(TokenType.RBRACKET):
            return ListLiteral(())

        list_items = [self._parse_literal()]
        while self._consume_token_if(TokenType.COMMA):
            list_items.append(self._parse_literal())

        self.expect_token(TokenType.RBRACKET, "Expected ',' or ']'")
        return ListLiteral(tuple(list_items))

    def _parse_literal(self) -> Literal:
        token = self._tokens[self._token_index]
        literal_value: str | int | float | bool | None
        match token.type:
            case TokenType.STRING:
                literal_value = token.value
            case TokenType.NUMBER:
                try:
                    literal_value = (
                        float(token.value) if "." in token.value else int(token.value)
                    )
                except ValueError as error:
                    # int() rejects text beyond the interpreter's digit limit.
                    raise ParseError("Number is too long", token.position) from error
            case TokenType.BOOL:
                literal_value = token.value == "true"
            case TokenType.NULL:
                literal_value = None
            case _:
                raise ParseError("Expected literal value", token.position)
        self._token_index += 1
        return Literal(literal_value)
