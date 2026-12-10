from __future__ import annotations

import re
from dataclasses import dataclass
from typing import TypeAlias, cast

from ._errors import FilterSyntaxError

_Scalar: TypeAlias = str | int | float | bool | None
_IDENTIFIER = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_NUMBER = re.compile(r"-?[0-9]+(?:\.[0-9]+)?")
_LITERALS: dict[str, _Scalar] = {"true": True, "false": False, "null": None}
_KEYWORDS = frozenset({"and", "or", "not", "in", "contains"})
_COMPARISONS = frozenset({"==", "!=", "<", "<=", ">", ">=", "in", "contains"})
_PRECEDENCE = {"or": 1, "and": 2, "not": 3}
_ESCAPES = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t"}


@dataclass(frozen=True, slots=True)
class _Token:
    kind: str
    offset: int
    value: _Scalar = None


@dataclass(frozen=True, slots=True)
class _Comparison:
    path: tuple[str, ...]
    operator: str
    operand: _Scalar | tuple[_Scalar, ...]


@dataclass(frozen=True, slots=True)
class _Not:
    operand: _Expression


@dataclass(frozen=True, slots=True)
class _Boolean:
    operator: str
    left: _Expression
    right: _Expression


_Expression: TypeAlias = _Comparison | _Not | _Boolean


class _Lexer:
    def __init__(self, source: str) -> None:
        self._source = source
        self._offset = 0

    def read(self) -> _Token:
        source = self._source
        offset = self._offset
        while offset < len(source) and source[offset] in " \t\n\r":
            offset += 1

        self._offset = offset
        if offset == len(source):
            return _Token("eof", offset)

        char = source[offset]
        if char in "\"'":
            return self._read_string(char)

        identifier = _IDENTIFIER.match(source, offset)
        if identifier is not None:
            self._offset = identifier.end()
            spelling = identifier.group()
            keyword = spelling.lower()
            if keyword in _LITERALS:
                return _Token("literal", offset, _LITERALS[keyword])
            if keyword in _KEYWORDS:
                return _Token(keyword, offset)
            return _Token("identifier", offset, spelling)

        number = _NUMBER.match(source, offset)
        if number is not None:
            self._offset = number.end()
            spelling = number.group()
            if "." in spelling:
                return _Token("literal", offset, float(spelling))
            if self._offset < len(source) and source[self._offset] == ".":
                raise FilterSyntaxError("Expected a digit after the decimal point", self._offset)
            return _Token("literal", offset, _parse_integer(spelling))

        if char in "=!<>":
            self._offset += 1
            if self._offset < len(source) and source[self._offset] == "=":
                self._offset += 1
                return _Token(char + "=", offset)
            if char in "<>":
                return _Token(char, offset)
            raise FilterSyntaxError(f"Expected '=' after {char!r}", offset)

        if char in "()[],.":
            self._offset += 1
            return _Token(char, offset)

        raise FilterSyntaxError(f"Unexpected character {char!r}", offset)

    def _read_string(self, quote: str) -> _Token:
        source = self._source
        start = self._offset
        offset = start + 1
        chars: list[str] = []

        while offset < len(source):
            char = source[offset]
            if char == quote:
                self._offset = offset + 1
                return _Token("literal", start, "".join(chars))

            if char == "\\":
                offset += 1
                if offset == len(source):
                    break
                escape = source[offset]
                if escape not in _ESCAPES:
                    raise FilterSyntaxError(f"Invalid escape sequence \\{escape}", offset - 1)
                char = _ESCAPES[escape]

            chars.append(char)
            offset += 1

        raise FilterSyntaxError("Unterminated string literal", offset)


def _parse_integer(spelling: str) -> int:
    try:
        return int(spelling)
    except ValueError:
        # Python can limit the length of a decimal string passed to int().
        digits = spelling.removeprefix("-")
        value = 0
        for start in range(0, len(digits), 9):
            block = digits[start : start + 9]
            value = value * 10 ** len(block) + int(block)
        return -value if spelling.startswith("-") else value


class _Parser:
    def __init__(self, source: str) -> None:
        self._lexer = _Lexer(source)
        self._token = self._lexer.read()

    def parse(self) -> _Expression:
        operands: list[_Expression] = []
        operators: list[_Token] = []
        expect_operand = True

        while True:
            token = self._token
            kind = token.kind
            if expect_operand:
                if kind in ("(", "not"):
                    operators.append(self._advance())
                    continue
                operands.append(self._parse_comparison())
                expect_operand = False
                continue

            if kind in ("and", "or"):
                # Reducing operators of equal precedence makes binary chains left-associative.
                while operators and _PRECEDENCE.get(operators[-1].kind, 0) >= _PRECEDENCE[kind]:
                    _reduce(operators, operands)
                operators.append(self._advance())
                expect_operand = True
                continue

            if kind == ")":
                while operators and operators[-1].kind != "(":
                    _reduce(operators, operands)
                if not operators:
                    raise FilterSyntaxError("Unexpected ')'", token.offset)
                operators.pop()
                self._advance()
                continue

            if kind != "eof":
                raise FilterSyntaxError("Expected a boolean operator or end of expression", token.offset)

            while operators:
                if operators[-1].kind == "(":
                    raise FilterSyntaxError("Expected ')'", token.offset)
                _reduce(operators, operands)
            return operands.pop()

    def _advance(self) -> _Token:
        token = self._token
        self._token = self._lexer.read()
        return token

    def _expect(self, kind: str, message: str) -> _Token:
        if self._token.kind != kind:
            raise FilterSyntaxError(message, self._token.offset)
        return self._advance()

    def _parse_comparison(self) -> _Comparison:
        field = self._expect("identifier", "Expected a field identifier")
        path = [cast(str, field.value)]
        while self._token.kind == ".":
            self._advance()
            field = self._expect("identifier", "Expected a field identifier after '.'")
            path.append(cast(str, field.value))

        if self._token.kind not in _COMPARISONS:
            raise FilterSyntaxError("Expected a comparison operator", self._token.offset)
        operator = self._advance().kind

        operand = (
            self._parse_list()
            if operator == "in"
            else self._expect("literal", "Expected a scalar literal").value
        )
        return _Comparison(tuple(path), operator, operand)

    def _parse_list(self) -> tuple[_Scalar, ...]:
        self._expect("[", "Expected '[' after 'in'")
        values: list[_Scalar] = []

        if self._token.kind != "]":
            values.append(self._expect("literal", "Expected a scalar list element").value)
            while self._token.kind == ",":
                self._advance()
                values.append(self._expect("literal", "Expected a scalar list element").value)

        self._expect("]", "Expected ']' after list elements")
        return tuple(values)


def _reduce(operators: list[_Token], operands: list[_Expression]) -> None:
    operator = operators.pop().kind
    right = operands.pop()
    if operator == "not":
        operands.append(_Not(right))
    else:
        operands.append(_Boolean(operator, operands.pop(), right))
