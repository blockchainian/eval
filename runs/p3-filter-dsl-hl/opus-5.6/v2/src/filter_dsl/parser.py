"""Parse a filter expression into an executable program."""

from dataclasses import dataclass

from .comparison import Comparison, MembershipComparison, ScalarComparison
from .errors import FilterSyntaxError
from .lexer import Literal, Token, TokenKind, tokenize
from .program import Instruction, Negate, Program, SkipRightOperand

_PRECEDENCE = {TokenKind.OR: 1, TokenKind.AND: 2, TokenKind.NOT: 3}


def parse_program(expression: str) -> Program:
    """Parse the whole expression, raising FilterSyntaxError when it is malformed."""
    return _Parser(expression).parse()


@dataclass(frozen=True, slots=True)
class _PendingOperator:
    """An operator, or open parenthesis, whose operand is still being parsed.

    `skip_position` is the instruction slot reserved for the short-circuit jump
    of AND and OR; the jump target is known only once the right operand ends.
    """

    kind: TokenKind
    skip_position: int = -1


class _Parser:
    """Operator-precedence parser with an explicit stack instead of recursion."""

    def __init__(self, expression: str) -> None:
        self._tokens = tokenize(expression)
        self._current = next(self._tokens)
        self._instructions: list[Instruction] = []
        self._pending: list[_PendingOperator] = []

    def parse(self) -> Program:
        while True:
            self._parse_operand_prefixes()
            self._instructions.append(self._parse_comparison())
            self._close_parentheses()

            if self._current.kind is TokenKind.END:
                break
            self._parse_binary_operator()

        self._complete_operators(minimum_precedence=0)
        if self._pending:
            raise self._unexpected("')'")

        return tuple(self._instructions)

    # Boolean structure

    def _parse_operand_prefixes(self) -> None:
        while self._current.kind in (TokenKind.NOT, TokenKind.LEFT_PAREN):
            self._pending.append(_PendingOperator(self._advance().kind))

    def _close_parentheses(self) -> None:
        while self._current.kind is TokenKind.RIGHT_PAREN:
            self._complete_operators(minimum_precedence=0)
            if not self._pending:
                raise self._unexpected("'AND', 'OR' or end of input")

            self._pending.pop()
            self._advance()

    def _parse_binary_operator(self) -> None:
        kind = self._current.kind
        if kind not in (TokenKind.AND, TokenKind.OR):
            raise self._unexpected("'AND', 'OR', ')' or end of input")

        self._advance()
        self._complete_operators(minimum_precedence=_PRECEDENCE[kind])

        # Reserve the jump slot; _complete_operators fills in the real target.
        skip_position = len(self._instructions)
        self._instructions.append(SkipRightOperand(kind is TokenKind.OR, skip_position + 1))
        self._pending.append(_PendingOperator(kind, skip_position))

    def _complete_operators(self, minimum_precedence: int) -> None:
        """Complete pending operators, up to the nearest open parenthesis."""
        while self._pending:
            pending = self._pending[-1]
            if pending.kind is TokenKind.LEFT_PAREN:
                return
            if _PRECEDENCE[pending.kind] < minimum_precedence:
                return

            self._pending.pop()
            if pending.kind is TokenKind.NOT:
                self._instructions.append(Negate())
            else:
                self._instructions[pending.skip_position] = SkipRightOperand(
                    deciding_result=pending.kind is TokenKind.OR,
                    target=len(self._instructions),
                )

    # Comparisons

    def _parse_comparison(self) -> Comparison:
        field_path = self._parse_field_path()

        if self._current.kind is TokenKind.IN:
            self._advance()
            return MembershipComparison(field_path, self._parse_literal_list())

        operator = self._expect(TokenKind.COMPARISON, "a comparison operator").text.lower()
        return ScalarComparison(field_path, operator, self._parse_literal())

    def _parse_field_path(self) -> tuple[str, ...]:
        names = [self._expect(TokenKind.IDENTIFIER, "a field name").text]

        while self._current.kind is TokenKind.DOT:
            self._advance()
            names.append(self._expect(TokenKind.IDENTIFIER, "a field name").text)

        return tuple(names)

    def _parse_literal_list(self) -> tuple[Literal, ...]:
        self._expect(TokenKind.LEFT_BRACKET, "'['")
        if self._current.kind is TokenKind.RIGHT_BRACKET:
            self._advance()
            return ()

        literals = [self._parse_literal()]
        while self._current.kind is TokenKind.COMMA:
            self._advance()
            literals.append(self._parse_literal())

        self._expect(TokenKind.RIGHT_BRACKET, "',' or ']'")
        return tuple(literals)

    def _parse_literal(self) -> Literal:
        return self._expect(TokenKind.LITERAL, "a literal").literal

    # Token stream

    def _expect(self, kind: TokenKind, description: str) -> Token:
        if self._current.kind is not kind:
            raise self._unexpected(description)
        return self._advance()

    def _advance(self) -> Token:
        """Consume and return the current token; END is never consumed."""
        consumed = self._current
        self._current = next(self._tokens)
        return consumed

    def _unexpected(self, expected: str) -> FilterSyntaxError:
        token = self._current
        found = "end of input" if token.kind is TokenKind.END else repr(token.text)
        return FilterSyntaxError(f"Expected {expected}, found {found}", token.offset)
