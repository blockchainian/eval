from decimal import Decimal

from .ast_nodes import BinaryExpr, ComparisonExpr, Expr, FieldRef, ListLiteral, Literal, UnaryExpr
from .errors import ParseError
from .lexer import Token, TokenType, tokenize

_COMPARISON_OPERATORS = {
    TokenType.EQ,
    TokenType.NEQ,
    TokenType.LT,
    TokenType.LTE,
    TokenType.GT,
    TokenType.GTE,
    TokenType.IN,
    TokenType.CONTAINS,
}


class _Parser:
    def __init__(self, tokens: list[Token]) -> None:
        self.tokens = tokens
        self.index = 0

    @property
    def current(self) -> Token:
        return self.tokens[self.index]

    def _advance(self) -> Token:
        token = self.current
        self.index += 1
        return token

    def _accept(self, kind: TokenType) -> bool:
        if self.current.type is kind:
            self._advance()
            return True
        return False

    def _expect(self, kind: TokenType, message: str) -> Token:
        if self.current.type is not kind:
            raise ParseError(message, self.current.position)
        return self._advance()

    def parse(self) -> Expr:
        expression = self._or_expr()
        self._expect(TokenType.EOF, "Expected end of input")
        return expression

    def _or_expr(self) -> Expr:
        left = self._and_expr()
        while self._accept(TokenType.OR):
            left = BinaryExpr("OR", left, self._and_expr())
        return left

    def _and_expr(self) -> Expr:
        left = self._not_expr()
        while self._accept(TokenType.AND):
            left = BinaryExpr("AND", left, self._not_expr())
        return left

    def _not_expr(self) -> Expr:
        if self._accept(TokenType.NOT):
            return UnaryExpr("NOT", self._not_expr())
        return self._primary()

    def _primary(self) -> Expr:
        if self._accept(TokenType.LPAREN):
            expression = self._or_expr()
            self._expect(TokenType.RPAREN, "Expected ')'")
            return expression
        return self._comparison()

    def _comparison(self) -> ComparisonExpr:
        path = [self._expect(TokenType.IDENT, "Expected field name").value]
        while self._accept(TokenType.DOT):
            path.append(self._expect(TokenType.IDENT, "Expected field name after '.'").value)

        token = self.current
        if token.type not in _COMPARISON_OPERATORS:
            raise ParseError("Expected comparison operator", token.position)
        self._advance()

        value = self._list_literal() if token.type is TokenType.IN else self._literal()
        return ComparisonExpr(FieldRef(tuple(path)), token.value.lower(), value)

    def _list_literal(self) -> ListLiteral:
        self._expect(TokenType.LBRACKET, "Expected '[' after 'in'")
        if self._accept(TokenType.RBRACKET):
            return ListLiteral(())

        items = [self._literal()]
        while self._accept(TokenType.COMMA):
            items.append(self._literal())
        self._expect(TokenType.RBRACKET, "Expected ',' or ']'")
        return ListLiteral(tuple(items))

    def _literal(self) -> Literal:
        token = self.current
        match token.type:
            case TokenType.STRING:
                value = token.value
            case TokenType.NUMBER:
                if "." in token.value:
                    value = float(token.value)
                else:
                    try:
                        value = int(token.value)
                    except ValueError:
                        # The lexer validated the digits. Decimal also handles
                        # integers beyond Python's string conversion limit.
                        value = int(Decimal(token.value))
            case TokenType.BOOL:
                value = token.value == "true"
            case TokenType.NULL:
                value = None
            case _:
                raise ParseError("Expected a literal", token.position)

        self._advance()
        return Literal(value)


def parse(source: str) -> Expr:
    return _Parser(tokenize(source)).parse()
