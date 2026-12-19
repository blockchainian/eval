from collections.abc import Callable

from .errors import FilterSyntaxError
from .expressions import Comparison, Expression, Junction, Negation
from .lexer import Scalar, Token, tokenize


class Parser:
    def __init__(self, source: str) -> None:
        self._tokens = tokenize(source)
        self._current = next(self._tokens)

    def _take(self, kind: str) -> Token:
        token = self._current
        if token.kind != kind:
            raise FilterSyntaxError(f"Expected {kind}", token.offset)

        self._current = next(self._tokens)
        return token

    def parse(self) -> Expression:
        expression = self._parse_or()
        if self._current.kind != "end":
            raise FilterSyntaxError("Unexpected trailing token", self._current.offset)
        return expression

    def _parse_or(self) -> Expression:
        return self._parse_chain("or", self._parse_and)

    def _parse_and(self) -> Expression:
        return self._parse_chain("and", self._parse_term)

    def _parse_chain(self, op: str, parse_child: Callable[[], Expression]) -> Expression:
        children = [parse_child()]
        while self._current.kind == op:
            self._take(op)
            children.append(parse_child())

        if len(children) == 1:
            return children[0]
        return Junction(op, tuple(children))

    def _parse_term(self) -> Expression:
        negate = False
        while self._current.kind == "not":
            self._take("not")
            negate = not negate

        if self._current.kind == "(":
            self._take("(")
            child = self._parse_or()
            self._take(")")
        else:
            child = self._parse_comparison()

        return Negation(child) if negate else child

    def _parse_comparison(self) -> Comparison:
        path = [str(self._take("identifier").value)]
        while self._current.kind == ".":
            self._take(".")
            path.append(str(self._take("identifier").value))

        op = self._current.kind
        if op not in {"==", "!=", "<", "<=", ">", ">=", "contains", "in"}:
            raise FilterSyntaxError("Expected comparison operator", self._current.offset)
        self._take(op)

        operand = self._parse_list() if op == "in" else self._take("scalar").value
        return Comparison(tuple(path), op, operand)

    def _parse_list(self) -> tuple[Scalar, ...]:
        self._take("[")
        items: list[Scalar] = []
        if self._current.kind != "]":
            items.append(self._take("scalar").value)
            while self._current.kind == ",":
                self._take(",")
                items.append(self._take("scalar").value)

        self._take("]")
        return tuple(items)
