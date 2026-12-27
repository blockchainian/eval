from __future__ import annotations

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


def parse(source: str) -> Expr:
    """Parse a filter DSL source string into an immutable AST expression."""
    tokens = tokenize(source)
    parser = _FilterParser(tokens)
    return parser.parse_filter_expr()


class _FilterParser:
    """Iterative parser for the filter DSL grammar."""

    def __init__(self, tokens: list[Token]) -> None:
        self._tokens = tokens
        self._token_index = 0

    def parse_filter_expr(self) -> Expr:
        operator_stack: list[str] = []
        operand_stack: list[Expr] = []

        while True:
            # Phase 1: consume prefix NOT operators and opening parentheses.
            while True:
                current = self._peek()
                if current.type is TokenType.NOT:
                    operator_stack.append("NOT")
                    self._advance()
                elif current.type is TokenType.LPAREN:
                    operator_stack.append("LPAREN")
                    self._advance()
                else:
                    break

            operand_stack.append(self._parse_comparison())
            self._reduce_not_operators(operator_stack, operand_stack)

            # Phase 2: consume closing parentheses and reduce enclosed groups.
            while self._peek().type is TokenType.RPAREN:
                rparen_token = self._peek()
                while operator_stack and operator_stack[-1] in ("AND", "OR"):
                    self._reduce_binary_operator(operator_stack, operand_stack)

                if not operator_stack or operator_stack[-1] != "LPAREN":
                    raise ParseError("Unexpected ')'", rparen_token.position)

                operator_stack.pop()
                self._advance()
                self._reduce_not_operators(operator_stack, operand_stack)

            # Phase 3: handle binary operator or end of input.
            next_token = self._peek()
            if next_token.type is TokenType.AND:
                while operator_stack and operator_stack[-1] == "AND":
                    self._reduce_binary_operator(operator_stack, operand_stack)
                operator_stack.append("AND")
                self._advance()
            elif next_token.type is TokenType.OR:
                while operator_stack and operator_stack[-1] in ("AND", "OR"):
                    self._reduce_binary_operator(operator_stack, operand_stack)
                operator_stack.append("OR")
                self._advance()
            elif next_token.type is TokenType.EOF:
                break
            else:
                raise ParseError(
                    f"Unexpected token {next_token.value or next_token.type.value!r}",
                    next_token.position,
                )

        eof_token = self._peek()
        while operator_stack:
            if operator_stack[-1] == "LPAREN":
                raise ParseError("Expected ')'", eof_token.position)
            self._reduce_binary_operator(operator_stack, operand_stack)

        return operand_stack[0]

    def _parse_comparison(self) -> ComparisonExpr:
        field_ref = self._parse_field_ref()

        operator_token = self._peek()
        operator_symbol = _COMPARISON_OPERATORS.get(operator_token.type)
        if operator_symbol is None:
            raise ParseError(
                f"Expected comparison operator, got {operator_token.type.value}",
                operator_token.position,
            )
        self._advance()

        if operator_token.type is TokenType.IN:
            rhs_value: Literal | ListLiteral = self._parse_list_literal()
        else:
            rhs_value = self._parse_literal()

        return ComparisonExpr(
            field=field_ref,
            operator=operator_symbol,
            value=rhs_value,
        )

    def _parse_field_ref(self) -> FieldRef:
        first_token = self._peek()
        if first_token.type is not TokenType.IDENT:
            raise ParseError(
                f"Expected field identifier, got {first_token.type.value}",
                first_token.position,
            )

        field_segments: list[str] = [first_token.value]
        self._advance()

        while self._peek().type is TokenType.DOT:
            self._advance()
            segment_token = self._peek()
            if segment_token.type is not TokenType.IDENT:
                raise ParseError(
                    f"Expected field identifier after '.', got {segment_token.type.value}",
                    segment_token.position,
                )
            field_segments.append(segment_token.value)
            self._advance()

        return FieldRef(path=tuple(field_segments))

    def _parse_list_literal(self) -> ListLiteral:
        open_token = self._peek()
        if open_token.type is not TokenType.LBRACKET:
            raise ParseError(
                f"Expected '[' after 'in', got {open_token.type.value}",
                open_token.position,
            )
        self._advance()

        list_items: list[Literal] = []
        if self._peek().type is TokenType.RBRACKET:
            self._advance()
            return ListLiteral(items=())

        while True:
            list_items.append(self._parse_literal())
            separator_token = self._peek()
            if separator_token.type is TokenType.COMMA:
                self._advance()
                continue
            if separator_token.type is TokenType.RBRACKET:
                self._advance()
                return ListLiteral(items=tuple(list_items))
            raise ParseError(
                f"Expected ',' or ']', got {separator_token.type.value}",
                separator_token.position,
            )

    def _parse_literal(self) -> Literal:
        token = self._peek()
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
            return Literal(value=token.value.lower() == "true")

        if token.type is TokenType.NULL:
            self._advance()
            return Literal(value=None)

        raise ParseError(
            f"Expected literal value, got {token.type.value}",
            token.position,
        )

    def _reduce_not_operators(
        self,
        operator_stack: list[str],
        operand_stack: list[Expr],
    ) -> None:
        while operator_stack and operator_stack[-1] == "NOT":
            operator_stack.pop()
            operand = operand_stack.pop()
            operand_stack.append(UnaryExpr(operator="NOT", operand=operand))

    def _reduce_binary_operator(
        self,
        operator_stack: list[str],
        operand_stack: list[Expr],
    ) -> None:
        operator = operator_stack.pop()
        right_expr = operand_stack.pop()
        left_expr = operand_stack.pop()
        operand_stack.append(
            BinaryExpr(operator=operator, left=left_expr, right=right_expr)
        )

    def _peek(self) -> Token:
        return self._tokens[self._token_index]

    def _advance(self) -> Token:
        token = self._tokens[self._token_index]
        if token.type is not TokenType.EOF:
            self._token_index += 1
        return token
