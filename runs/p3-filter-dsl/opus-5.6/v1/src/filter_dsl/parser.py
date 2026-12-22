"""Recursive descent parser for the filter DSL."""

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


def parse(source: str) -> Expr:
    """Parse source into an immutable expression tree."""
    return _Parser(tokenize(source)).parse_expression()


class _Parser:
    """Consumes a token list, with one method per grammar rule."""

    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._index = 0

    def parse_expression(self) -> Expr:
        expression = self._parse_or()
        self._expect(TokenType.EOF, "end of input")
        return expression

    # Boolean expressions, from lowest to highest precedence

    def _parse_or(self) -> Expr:
        left = self._parse_and()
        while self._accept(TokenType.OR):
            right = self._parse_and()
            left = BinaryExpr("OR", left, right)
        return left

    def _parse_and(self) -> Expr:
        left = self._parse_not()
        while self._accept(TokenType.AND):
            right = self._parse_not()
            left = BinaryExpr("AND", left, right)
        return left

    def _parse_not(self) -> Expr:
        if self._accept(TokenType.NOT):
            return UnaryExpr("NOT", self._parse_not())
        return self._parse_primary()

    def _parse_primary(self) -> Expr:
        if self._accept(TokenType.LPAREN):
            expression = self._parse_or()
            self._expect(TokenType.RPAREN, "')'")
            return expression
        return self._parse_comparison()

    # Comparisons

    def _parse_comparison(self) -> ComparisonExpr:
        field = self._parse_field_ref()

        operator = _COMPARISON_OPERATORS.get(self._current.type)
        if operator is None:
            raise self._unexpected_token("a comparison operator")
        self._advance()

        if operator == "in":
            return ComparisonExpr(field, operator, self._parse_list())
        return ComparisonExpr(field, operator, self._parse_literal())

    def _parse_field_ref(self) -> FieldRef:
        path = [self._expect(TokenType.IDENT, "a field name").value]
        while self._accept(TokenType.DOT):
            path.append(self._expect(TokenType.IDENT, "a field name").value)
        return FieldRef(tuple(path))

    def _parse_list(self) -> ListLiteral:
        self._expect(TokenType.LBRACKET, "'['")
        if self._accept(TokenType.RBRACKET):
            return ListLiteral(())

        items = [self._parse_literal()]
        while self._accept(TokenType.COMMA):
            items.append(self._parse_literal())
        self._expect(TokenType.RBRACKET, "',' or ']'")
        return ListLiteral(tuple(items))

    def _parse_literal(self) -> Literal:
        token = self._current
        match token.type:
            case TokenType.STRING:
                literal = Literal(token.value)
            case TokenType.NUMBER if "." in token.value:
                literal = Literal(float(token.value))
            case TokenType.NUMBER:
                literal = Literal(int(token.value))
            case TokenType.BOOL:
                literal = Literal(token.value == "true")
            case TokenType.NULL:
                literal = Literal(None)
            case _:
                raise self._unexpected_token("a literal value")

        self._advance()
        return literal

    # Token cursor

    @property
    def _current(self) -> Token:
        return self._tokens[self._index]

    def _advance(self) -> None:
        # EOF stays current so that errors can always point at a token.
        if self._current.type is not TokenType.EOF:
            self._index += 1

    def _accept(self, token_type: TokenType) -> bool:
        """Consume the current token if it has the given type."""
        if self._current.type is not token_type:
            return False
        self._advance()
        return True

    def _expect(self, token_type: TokenType, description: str) -> Token:
        """Consume and return the current token, which must have the given type."""
        token = self._current
        if token.type is not token_type:
            raise self._unexpected_token(description)
        self._advance()
        return token

    def _unexpected_token(self, expected: str) -> ParseError:
        token = self._current
        found = "end of input" if token.type is TokenType.EOF else repr(token.value)
        return ParseError(f"Expected {expected}, found {found}", token.position)
