"""Unit tests for the query filter DSL lexer."""

from __future__ import annotations

import unittest

from filter_dsl import FilterError, FilterSyntaxError
from filter_dsl.lexer import TokenKind, tokenize


class TestWhitespaceAndKeywords(unittest.TestCase):
    """Tests for ASCII whitespace handling, identifiers, and case-insensitive keywords."""

    def test_ignore_ascii_whitespace(self) -> None:
        tokens = tokenize(" \t\n\r name \t == \r\n 'ok' \n")

        kinds = [t.kind for t in tokens]
        self.assertEqual(
            kinds,
            [TokenKind.IDENT, TokenKind.EQ, TokenKind.STRING, TokenKind.EOF],
        )

    def test_match_keywords_case_insensitively(self) -> None:
        source = "and AnD OR oR Not nOT In CONTAINS TrUe fAlSe NuLl"
        tokens = tokenize(source)

        kinds = [t.kind for t in tokens]
        self.assertEqual(
            kinds,
            [
                TokenKind.AND,
                TokenKind.AND,
                TokenKind.OR,
                TokenKind.OR,
                TokenKind.NOT,
                TokenKind.NOT,
                TokenKind.IN,
                TokenKind.CONTAINS,
                TokenKind.TRUE,
                TokenKind.FALSE,
                TokenKind.NULL,
                TokenKind.EOF,
            ],
        )
        self.assertIs(tokens[8].value, True)
        self.assertIs(tokens[9].value, False)
        self.assertIs(tokens[10].value, None)

    def test_scan_identifiers_with_underscores_and_digits(self) -> None:
        tokens = tokenize("_a1 user_2 AND_flag true1")

        self.assertEqual(
            [(t.kind, t.value, t.position) for t in tokens[:-1]],
            [
                (TokenKind.IDENT, "_a1", 0),
                (TokenKind.IDENT, "user_2", 4),
                (TokenKind.IDENT, "AND_flag", 11),
                (TokenKind.IDENT, "true1", 20),
            ],
        )


class TestStringLiterals(unittest.TestCase):
    """Tests for single- and double-quoted string literals and escape handling."""

    def test_scan_double_and_single_quoted_escapes(self) -> None:
        source = r'"a\\b\"c\'d\ne\tf" ' + r"'x\\y\'z\"w\n\t'"
        tokens = tokenize(source)

        self.assertEqual(tokens[0].kind, TokenKind.STRING)
        self.assertEqual(tokens[0].value, "a\\b\"c'd\ne\tf")
        self.assertEqual(tokens[0].position, 0)

        self.assertEqual(tokens[1].kind, TokenKind.STRING)
        self.assertEqual(tokens[1].value, "x\\y'z\"w\n\t")

    def test_scan_empty_strings(self) -> None:
        tokens = tokenize('"" \'\'')

        self.assertEqual(tokens[0].value, "")
        self.assertEqual(tokens[1].value, "")

    def test_reject_unterminated_string_with_exact_position(self) -> None:
        with self.assertRaises(FilterSyntaxError) as ctx:
            tokenize('name == "abc')

        self.assertIsInstance(ctx.exception, FilterError)
        self.assertEqual(ctx.exception.position, 8)

    def test_reject_unterminated_string_ending_with_backslash(self) -> None:
        with self.assertRaises(FilterSyntaxError) as ctx:
            tokenize("name == 'abc\\")

        self.assertEqual(ctx.exception.position, 8)

    def test_reject_invalid_escape_with_exact_position(self) -> None:
        with self.assertRaises(FilterSyntaxError) as ctx:
            tokenize(r'name == "ab\xcd"')

        self.assertEqual(ctx.exception.position, 11)


class TestNumericLiterals(unittest.TestCase):
    """Tests for integer and floating-point literals and malformed number errors."""

    def test_scan_positive_and_negative_ints_and_floats(self) -> None:
        tokens = tokenize("0 42 -7 3.14 -0.5")

        self.assertEqual(tokens[0].kind, TokenKind.INT)
        self.assertEqual(tokens[0].value, 0)
        self.assertIs(type(tokens[0].value), int)

        self.assertEqual(tokens[1].kind, TokenKind.INT)
        self.assertEqual(tokens[1].value, 42)
        self.assertIs(type(tokens[1].value), int)

        self.assertEqual(tokens[2].kind, TokenKind.INT)
        self.assertEqual(tokens[2].value, -7)
        self.assertIs(type(tokens[2].value), int)

        self.assertEqual(tokens[3].kind, TokenKind.FLOAT)
        self.assertEqual(tokens[3].value, 3.14)
        self.assertIs(type(tokens[3].value), float)

        self.assertEqual(tokens[4].kind, TokenKind.FLOAT)
        self.assertEqual(tokens[4].value, -0.5)
        self.assertIs(type(tokens[4].value), float)

    def test_reject_lone_minus_with_exact_position(self) -> None:
        with self.assertRaises(FilterSyntaxError) as ctx:
            tokenize("a == -")

        self.assertEqual(ctx.exception.position, 5)

        with self.assertRaises(FilterSyntaxError) as ctx_space:
            tokenize("a == - 1")

        self.assertEqual(ctx_space.exception.position, 5)

    def test_reject_trailing_dot_with_exact_position(self) -> None:
        with self.assertRaises(FilterSyntaxError) as ctx:
            tokenize("a == 3.")

        self.assertEqual(ctx.exception.position, 6)

        with self.assertRaises(FilterSyntaxError) as ctx_space:
            tokenize("a == 3. ")

        self.assertEqual(ctx_space.exception.position, 6)


class TestOperatorsAndUnexpectedChars(unittest.TestCase):
    """Tests for operator tokens and lexical error offsets."""

    def test_scan_all_operators_and_punctuation(self) -> None:
        tokens = tokenize("( ) [ ] , . == != <= >= < >")

        kinds = [t.kind for t in tokens]
        self.assertEqual(
            kinds,
            [
                TokenKind.LPAREN,
                TokenKind.RPAREN,
                TokenKind.LBRACKET,
                TokenKind.RBRACKET,
                TokenKind.COMMA,
                TokenKind.DOT,
                TokenKind.EQ,
                TokenKind.NE,
                TokenKind.LE,
                TokenKind.GE,
                TokenKind.LT,
                TokenKind.GT,
                TokenKind.EOF,
            ],
        )

    def test_reject_lone_equals_with_exact_position(self) -> None:
        with self.assertRaises(FilterSyntaxError) as ctx:
            tokenize("a = 1")

        self.assertEqual(ctx.exception.position, 2)

    def test_reject_lone_bang_with_exact_position(self) -> None:
        with self.assertRaises(FilterSyntaxError) as ctx:
            tokenize("!a == 1")

        self.assertEqual(ctx.exception.position, 0)

    def test_reject_unexpected_characters_with_exact_position(self) -> None:
        for source, expected_pos in [
            ("a == 1 @", 7),
            ("a & b", 2),
            ("a == \v 1", 5),
            ("  $x == 1", 2),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    tokenize(source)

                self.assertEqual(ctx.exception.position, expected_pos)


if __name__ == "__main__":
    unittest.main()
