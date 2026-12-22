"""Unit tests for lexical analysis of the query filter DSL."""

from __future__ import annotations

import unittest

from filter_dsl import FilterError, FilterSyntaxError, compile_filter, evaluate_filter


class TestLexicalKeywordsAndIdentifiers(unittest.TestCase):
    """Tests for case-insensitive keywords, whitespace handling, and identifiers."""

    def test_case_insensitive_keywords(self) -> None:
        record = {"a": True, "b": False, "c": None, "tags": ["x"], "name": "alice"}
        expression = (
            "nOt a == FaLsE aNd b == false oR "
            "(c == NuLl AnD tags CoNtAiNs 'x' AND name iN ['alice'])"
        )
        self.assertTrue(evaluate_filter(expression, record))

    def test_ascii_whitespace_variants_ignored(self) -> None:
        expression = " \t\n\r user.age \t == \r\n 30 \n "
        self.assertTrue(evaluate_filter(expression, {"user": {"age": 30}}))

    def test_non_ascii_whitespace_is_syntax_error(self) -> None:
        expression = "x\u00a0== 1"
        with self.assertRaises(FilterSyntaxError) as ctx:
            compile_filter(expression)
        self.assertIsInstance(ctx.exception, FilterError)
        self.assertEqual(ctx.exception.offset, 1)

    def test_vertical_tab_and_form_feed_are_syntax_errors(self) -> None:
        for ch in ("\v", "\f"):
            with self.subTest(ch=repr(ch)):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    compile_filter(f"x{ch}== 1")
                self.assertEqual(ctx.exception.offset, 1)

    def test_identifiers_with_underscores_and_digits(self) -> None:
        record = {"_private_1": {"field_2B": 9}}
        self.assertTrue(evaluate_filter("_private_1.field_2B == 9", record))


class TestLexicalStrings(unittest.TestCase):
    """Tests for string literals and escape sequences."""

    def test_double_and_single_quoted_strings_with_escapes(self) -> None:
        expected = 'a\\b"c\'d\ne\tf'
        double_expr = r'text == "a\\b\"c\'d\ne\tf"'
        single_expr = r"text == 'a\\b\"c\'d\ne\tf'"

        self.assertTrue(evaluate_filter(double_expr, {"text": expected}))
        self.assertTrue(evaluate_filter(single_expr, {"text": expected}))

    def test_empty_string_literals(self) -> None:
        self.assertTrue(evaluate_filter('text == ""', {"text": ""}))
        self.assertTrue(evaluate_filter("text == ''", {"text": ""}))

    def test_unterminated_double_quoted_string(self) -> None:
        with self.assertRaises(FilterSyntaxError) as ctx:
            compile_filter('name == "alice')
        self.assertEqual(ctx.exception.offset, 8)

    def test_unterminated_single_quoted_string(self) -> None:
        with self.assertRaises(FilterSyntaxError) as ctx:
            compile_filter("name == 'alice")
        self.assertEqual(ctx.exception.offset, 8)

    def test_unterminated_string_ending_with_backslash(self) -> None:
        with self.assertRaises(FilterSyntaxError) as ctx:
            compile_filter('name == "abc\\')
        self.assertEqual(ctx.exception.offset, 8)

    def test_invalid_escape_sequence_reports_backslash_offset(self) -> None:
        with self.assertRaises(FilterSyntaxError) as ctx:
            compile_filter(r'name == "ab\qcd"')
        self.assertEqual(ctx.exception.offset, 11)


class TestLexicalNumbers(unittest.TestCase):
    """Tests for integer and floating-point literals."""

    def test_positive_negative_int_and_float_literals(self) -> None:
        record = {"z": 0, "pos": 42, "neg": -7, "pi": 3.14, "half": -0.5}
        self.assertTrue(evaluate_filter("z == 0", record))
        self.assertTrue(evaluate_filter("pos == 42", record))
        self.assertTrue(evaluate_filter("neg == -7", record))
        self.assertTrue(evaluate_filter("pi == 3.14", record))
        self.assertTrue(evaluate_filter("half == -0.5", record))

    def test_int_and_float_preserve_types_in_ast(self) -> None:
        compiled_int = compile_filter("n == 7")
        compiled_float = compile_filter("n == 7.0")
        self.assertIs(type(compiled_int._root.right), int)  # type: ignore[union-attr]
        self.assertIs(type(compiled_float._root.right), float)  # type: ignore[union-attr]

    def test_lone_minus_errors_at_minus_offset(self) -> None:
        cases = [
            ("x == -", 5),
            ("x == - 5", 5),
            ("x == -a", 5),
            ("x == -.5", 5),
        ]
        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    compile_filter(expression)
                self.assertEqual(ctx.exception.offset, expected_offset)

    def test_trailing_dot_errors_at_dot_offset(self) -> None:
        cases = [
            ("x == 3.", 6),
            ("x == -3.", 7),
            ("x == 3. AND y == 1", 6),
        ]
        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    compile_filter(expression)
                self.assertEqual(ctx.exception.offset, expected_offset)


class TestLexicalOperatorsAndUnexpectedChars(unittest.TestCase):
    """Tests for invalid operators and unexpected characters."""

    def test_lone_equals_reports_exact_offset(self) -> None:
        with self.assertRaises(FilterSyntaxError) as ctx:
            compile_filter("x = 1")
        self.assertEqual(ctx.exception.offset, 2)

    def test_lone_bang_reports_exact_offset(self) -> None:
        with self.assertRaises(FilterSyntaxError) as ctx:
            compile_filter("x ! 1")
        self.assertEqual(ctx.exception.offset, 2)

    def test_unexpected_characters_report_exact_offset(self) -> None:
        cases = [
            ("x == @", 5),
            ("x == 1 & y == 2", 7),
            ("x == 1 | y == 2", 7),
            ("$x == 1", 0),
        ]
        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    compile_filter(expression)
                self.assertEqual(ctx.exception.offset, expected_offset)


if __name__ == "__main__":
    unittest.main()
