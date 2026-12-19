from __future__ import annotations

import unittest

from filter_dsl import FilterError, FilterSyntaxError
from filter_dsl.lexer import TokenType, tokenize


class TestLexerTokens(unittest.TestCase):
    def test_case_insensitive_keywords(self) -> None:
        tokens = tokenize("AND and AnD OR or NOT not IN in CONTAINS contains true TRUE false FALSE null NULL")
        expected_kinds = [
            TokenType.AND,
            TokenType.AND,
            TokenType.AND,
            TokenType.OR,
            TokenType.OR,
            TokenType.NOT,
            TokenType.NOT,
            TokenType.IN,
            TokenType.IN,
            TokenType.CONTAINS,
            TokenType.CONTAINS,
            TokenType.BOOL,
            TokenType.BOOL,
            TokenType.BOOL,
            TokenType.BOOL,
            TokenType.NULL,
            TokenType.NULL,
            TokenType.EOF,
        ]
        self.assertEqual([tok.kind for tok in tokens], expected_kinds)
        self.assertIs(tokens[11].value, True)
        self.assertIs(tokens[12].value, True)
        self.assertIs(tokens[13].value, False)
        self.assertIs(tokens[14].value, False)
        self.assertIsNone(tokens[15].value)
        self.assertIsNone(tokens[16].value)

    def test_identifiers_and_ascii_whitespace(self) -> None:
        tokens = tokenize(" \t\n\r_foo bar_123 Baz0 \r\n")
        self.assertEqual(
            [(tok.kind, tok.value, tok.position) for tok in tokens],
            [
                (TokenType.IDENT, "_foo", 4),
                (TokenType.IDENT, "bar_123", 9),
                (TokenType.IDENT, "Baz0", 17),
                (TokenType.EOF, None, 24),
            ],
        )

    def test_operators_and_punctuation(self) -> None:
        tokens = tokenize("()[],.==!=<=><>=")
        self.assertEqual(
            [tok.kind for tok in tokens],
            [
                TokenType.LPAREN,
                TokenType.RPAREN,
                TokenType.LBRACKET,
                TokenType.RBRACKET,
                TokenType.COMMA,
                TokenType.DOT,
                TokenType.EQ,
                TokenType.NE,
                TokenType.LE,
                TokenType.GT,
                TokenType.LT,
                TokenType.GE,
                TokenType.EOF,
            ],
        )

    def test_string_literals_and_escapes(self) -> None:
        source = r'"hello\n\t\"\'\\" ' + r"'single\n\t\"\'\\' " + '"" ' + "''"
        tokens = tokenize(source)
        self.assertEqual(tokens[0].kind, TokenType.STRING)
        self.assertEqual(tokens[0].value, "hello\n\t\"'\\")
        self.assertEqual(tokens[1].kind, TokenType.STRING)
        self.assertEqual(tokens[1].value, "single\n\t\"'\\")
        self.assertEqual(tokens[2].value, "")
        self.assertEqual(tokens[3].value, "")

    def test_numeric_literals_int_and_float(self) -> None:
        tokens = tokenize("0 42 -7 3.14 -0.5 -0 0.0")
        values = [tok.value for tok in tokens[:-1]]
        kinds = [tok.kind for tok in tokens[:-1]]

        self.assertEqual(
            kinds,
            [
                TokenType.INT,
                TokenType.INT,
                TokenType.INT,
                TokenType.FLOAT,
                TokenType.FLOAT,
                TokenType.INT,
                TokenType.FLOAT,
            ],
        )
        self.assertEqual(values, [0, 42, -7, 3.14, -0.5, 0, 0.0])
        self.assertIs(type(values[0]), int)
        self.assertIs(type(values[1]), int)
        self.assertIs(type(values[2]), int)
        self.assertIs(type(values[3]), float)
        self.assertIs(type(values[4]), float)
        self.assertIs(type(values[5]), int)
        self.assertIs(type(values[6]), float)


class TestLexerErrors(unittest.TestCase):
    def assert_lex_error(self, source: str, expected_pos: int) -> None:
        with self.assertRaises(FilterSyntaxError) as ctx:
            tokenize(source)
        self.assertIsInstance(ctx.exception, FilterError)
        self.assertEqual(ctx.exception.position, expected_pos)

    def test_unterminated_strings(self) -> None:
        self.assert_lex_error('"abc', 0)
        self.assert_lex_error("x == 'unterminated", 5)
        self.assert_lex_error('x == "trailing\\', 5)

    def test_invalid_escapes(self) -> None:
        self.assert_lex_error(r'"bad\xescape"', 4)
        self.assert_lex_error(r"a == '\r'", 6)
        self.assert_lex_error(r"'ok\n\a'", 5)

    def test_lone_equals_and_bang(self) -> None:
        self.assert_lex_error("x = 1", 2)
        self.assert_lex_error("x =", 2)
        self.assert_lex_error("!x", 0)
        self.assert_lex_error("x ! 1", 2)

    def test_invalid_numbers(self) -> None:
        self.assert_lex_error("-", 0)
        self.assert_lex_error("x == -", 5)
        self.assert_lex_error("x == -a", 5)
        self.assert_lex_error("x == -.5", 5)
        self.assert_lex_error("x == - 5", 5)
        self.assert_lex_error("3.", 1)
        self.assert_lex_error("x == 3.", 6)
        self.assert_lex_error("x == -3. ", 7)
        self.assert_lex_error("x == 3.a", 6)

    def test_unexpected_characters(self) -> None:
        self.assert_lex_error("x == @", 5)
        self.assert_lex_error("$foo == 1", 0)
        self.assert_lex_error("a == 1 & b == 2", 7)
        self.assert_lex_error("a\u00a0== 1", 1)
        self.assert_lex_error("a\v== 1", 1)


if __name__ == "__main__":
    unittest.main()
