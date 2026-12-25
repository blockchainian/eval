from __future__ import annotations

import unittest

from filter_dsl import FilterSyntaxError, compile_filter, evaluate_filter


class KeywordLexingTests(unittest.TestCase):
    """Tests for case-insensitive keywords and reserved identifier rejection."""

    def test_case_insensitive_keywords(self) -> None:
        cases: list[tuple[str, dict[str, object], bool]] = [
            ("a == 1 AND b == 2", {"a": 1, "b": 2}, True),
            ("a == 1 and b == 2", {"a": 1, "b": 2}, True),
            ("a == 1 AnD b == 2", {"a": 1, "b": 2}, True),
            ("a == 1 OR b == 2", {"a": 0, "b": 2}, True),
            ("a == 1 or b == 2", {"a": 0, "b": 2}, True),
            ("NOT a == 1", {"a": 2}, True),
            ("not a == 1", {"a": 2}, True),
            ("a IN [1, 2]", {"a": 2}, True),
            ("a in [1, 2]", {"a": 2}, True),
            ("name CONTAINS 'foo'", {"name": "foobar"}, True),
            ("name contains 'foo'", {"name": "foobar"}, True),
            ("flag == TRUE", {"flag": True}, True),
            ("flag == true", {"flag": True}, True),
            ("flag == FALSE", {"flag": False}, True),
            ("flag == false", {"flag": False}, True),
            ("missing == NULL", {"missing": None}, True),
            ("missing == null", {"missing": None}, True),
        ]

        for expression, record, expected in cases:
            with self.subTest(expression=expression):
                self.assertEqual(evaluate_filter(expression, record), expected)

    def test_reserved_keywords_rejected_as_field_identifiers(self) -> None:
        reserved_keywords = ("AND", "or", "NoT", "in", "CONTAINS", "true", "FALSE", "null")

        for keyword in reserved_keywords:
            with self.subTest(keyword=keyword):
                with self.assertRaises(FilterSyntaxError) as context:
                    compile_filter(f"{keyword} == 1")
                expected_offset = 0 if keyword.lower() != "not" else len(keyword) + 1
                self.assertEqual(context.exception.offset, expected_offset)


class StringLiteralTests(unittest.TestCase):
    """Tests for single- and double-quoted strings and supported escapes."""

    def test_quoted_strings_and_escape_sequences(self) -> None:
        cases: list[tuple[str, str]] = [
            ('s == ""', ""),
            ("s == ''", ""),
            ('s == "it\'s fine"', "it's fine"),
            ("s == 'say \"hi\"'", 'say "hi"'),
            (r's == "a\\b"', "a\\b"),
            (r's == "line1\nline2\tend"', "line1\nline2\tend"),
            (r"s == 'quote\'and\"and\\slash\n\t'", "quote'and\"and\\slash\n\t"),
        ]

        for expression, expected_value in cases:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate_filter(expression, {"s": expected_value}))


class NumericLiteralAndWhitespaceTests(unittest.TestCase):
    """Tests for numeric literals and ASCII whitespace handling."""

    def test_positive_and_negative_int_and_float_literals(self) -> None:
        cases: list[tuple[str, int | float]] = [
            ("n == 0", 0),
            ("n == 42", 42),
            ("n == -7", -7),
            ("n == 3.14", 3.14),
            ("n == -0.5", -0.5),
        ]

        for expression, expected_value in cases:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate_filter(expression, {"n": expected_value}))

    def test_ascii_whitespace_is_ignored(self) -> None:
        expression = " \t\n\r a \t == \r\n 1 \t AND \n b \r in \t [ 1 , \n 2 ] \r\n "
        self.assertTrue(evaluate_filter(expression, {"a": 1, "b": 2}))


class LexicalErrorOffsetTests(unittest.TestCase):
    """Tests for exact 0-based offsets on lexical errors."""

    def test_lexical_errors_report_exact_offset(self) -> None:
        cases: list[tuple[str, int]] = [
            ('x == "unterminated', 5),
            ("x == 'unterminated", 5),
            ('x == "trailing\\', 5),
            (r'x == "bad\q"', 9),
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == -a", 5),
            ("x == 3.", 6),
            ("x == 3. + 1", 6),
            ("x ==\u00a01", 4),
            ("x == @", 5),
        ]

        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as context:
                    compile_filter(expression)
                self.assertEqual(context.exception.offset, expected_offset)


if __name__ == "__main__":
    unittest.main()
