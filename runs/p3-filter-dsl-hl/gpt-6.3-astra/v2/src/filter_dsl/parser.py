from collections.abc import Callable, Iterable

from .errors import FilterSyntaxError
from .evaluation import ORDERING, Comparison, Predicate
from .lexer import Scalar, Token, tokenize

_OPERATORS = {"==", "!=", "contains", "in", *ORDERING}


class Parser:
    def __init__(self, source: str) -> None:
        self._tokens = tokenize(source)
        self._current = next(self._tokens)

    def _take(self, kind: str) -> Token:
        token = self._current
        if token.kind != kind:
            raise FilterSyntaxError(f"Expected {kind}", token.position)
        self._current = next(self._tokens)
        return token

    def _accept(self, kind: str) -> bool:
        if self._current.kind != kind:
            return False
        self._take(kind)
        return True

    def parse(self) -> Predicate:
        predicate = self._parse_or()
        if self._current.kind != "end":
            raise FilterSyntaxError("Unexpected trailing token", self._current.position)
        return predicate

    def _parse_or(self) -> Predicate:
        return self._parse_chain("or", self._parse_and, any)

    def _parse_and(self) -> Predicate:
        return self._parse_chain("and", self._parse_unary, all)

    def _parse_chain(
        self,
        op: str,
        parse_term: Callable[[], Predicate],
        combine: Callable[[Iterable[bool]], bool],
    ) -> Predicate:
        terms = [parse_term()]
        while self._accept(op):
            terms.append(parse_term())

        if len(terms) == 1:
            return terms[0]

        predicates = tuple(terms)
        return lambda record: combine(test(record) for test in predicates)

    def _parse_unary(self) -> Predicate:
        negate = False
        while self._accept("not"):
            negate = not negate

        if self._accept("("):
            test = self._parse_or()
            self._take(")")
        else:
            test = self._parse_comparison()

        if negate:
            return lambda record: not test(record)
        return test

    def _parse_comparison(self) -> Comparison:
        path = [str(self._take("identifier").value)]
        while self._accept("."):
            path.append(str(self._take("identifier").value))

        op = self._current.kind
        if op not in _OPERATORS:
            raise FilterSyntaxError("Expected comparison operator", self._current.position)
        self._take(op)

        operand = self._parse_list() if op == "in" else self._take("literal").value
        return Comparison(tuple(path), op, operand)

    def _parse_list(self) -> tuple[Scalar, ...]:
        self._take("[")
        if self._accept("]"):
            return ()

        values = [self._take("literal").value]
        while self._accept(","):
            values.append(self._take("literal").value)
        self._take("]")
        return tuple(values)
