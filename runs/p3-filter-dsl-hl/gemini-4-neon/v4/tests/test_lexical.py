"""Tests for query filter DSL lexical analysis and lexical error reporting."""

from __future__ import annotations

import unittest

from filter_dsl import FilterError, FilterSyntaxError, compile_filter, evaluate_filter


class TestLexicalTokens(unittest.TestCase):
    """Valid lexical constructs: whitespace, keywords, strings, and numbers."""

    def test_case_insensitive_keywords(self) -> None:
        record = {
            "active": True,
            "deleted": False,
            "note": None,
            "tags": ["alpha", "beta"],
            "role": "admin",
        }
        expression = (
            "active == TRUE aNd deleted == FaLsE "
            "AnD note == NuLl "
            "aNd role iN ['admin', 'ops'] "
            "AnD tags CoNtAiNs 'alpha' "
            "oR nOt active == true"
        )

        self.assertTrue(evaluate_filter(expression, record))

    def test_ascii_whitespace_variants_are_ignored(self) -> None:
        expression = " \t\n\r a \t == \r\n 1 \t AND \n b != 'x' \r "
        self.assertTrue(evaluate_filter(expression, {"a": 1, "b": "y"}))

    def test_single_and_double_quoted_strings_with_escapes(self) -> None:
        cases = [
            (r'text == "hello\nworld\t!"', "hello\nworld\t!"),
            (r"text == 'hello\nworld\t!'", "hello\nworld\t!"),
            (r'text == "a\\b\"c\'d"', "a\\b\"c'd"),
            (r"text == 'a\\b\"c\'d'", "a\\b\"c'd"),
            ('text == ""', ""),
            ("text == ''", ""),
            ('''text == "it's ok"''', "it's ok"),
            ('''text == 'say "hi"' ''', 'say "hi"'),
        ]

        for expression, expected in cases:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate_filter(expression, {"text": expected}))

    def test_numeric_literals_int_and_float(self) -> None:
        cases = [
            ("n == 0", 0),
            ("n == 42", 42),
            ("n == -7", -7),
            ("n == 3.14", 3.14),
            ("n == -0.5", -0.5),
            ("n == 0.0", 0.0),
        ]

        for expression, record_value in cases:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate_filter(expression, {"n": record_value}))


class TestLexicalErrors(unittest.TestCase):
    """Exact 0-based error offsets for invalid lexical input."""

    def _assert_syntax_error_offset(self, expression: str, expected_offset: int) -> None:
        with self.assertRaises(FilterSyntaxError) as ctx:
            compile_filter(expression)

        error = ctx.exception
        self.assertIsInstance(error, FilterError)
        self.assertEqual(error.offset, expected_offset)
        self.assertTrue(error.message)

    def test_unterminated_strings(self) -> None:
        cases = [
            ('a == "hello', 5),
            ("a == 'world", 5),
            ('a == "trailing\\', 5),
        ]

        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                self._assert_syntax_error_offset(expression, expected_offset)

    def test_invalid_escape_sequences(self) -> None:
        cases = [
            (r'a == "\x"', 6),
            (r"a == 'ok\r'", 8),
            (r'a == "\a"', 6),
        ]

        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                self._assert_syntax_error_offset(expression, expected_offset)

    def test_lone_equals_and_bang(self) -> None:
        cases = [
            ("a = 1", 2),
            ("a =", 2),
            ("!a == 1", 0),
            ("a ! 1", 2),
            ("a !", 2),
        ]

        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                self._assert_syntax_error_offset(expression, expected_offset)

    def test_invalid_numbers(self) -> None:
        cases = [
            ("a == -", 5),
            ("a == - 1", 5),
            ("a == -a", 5),
            ("a == 3.", 6),
            ("a == -3.", 7),
            ("a == 3. ", 6),
            ("a == 3.a", 6),
        ]

        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                self._assert_syntax_error_offset(expression, expected_offset)

    def test_unexpected_characters(self) -> None:
        cases = [
            ("a == 1 @", 7),
            ("$a == 1", 0),
            ("a == 1 && b == 2", 7),
            ("a == 1 || b == 2", 7),
            ("a\u00a0== 1", 1),
            ("a\x0b== 1", 1),
        ]

        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                self._assert_syntax_error_offset(expression, expected_offset)


if __name__ == "__main__":
    unittest.main()
