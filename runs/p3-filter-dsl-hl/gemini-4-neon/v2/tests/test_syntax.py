from __future__ import annotations

import unittest

from filter_dsl import (
    FilterError,
    FilterSyntaxError,
    compile_filter,
    evaluate_filter,
)


class TestLexicalSyntax(unittest.TestCase):
    def test_ascii_whitespace_and_case_insensitive_keywords(self) -> None:
        expression = (
            " \t\n\r nOt (status == 'open' aNd flag != TrUe "
            "Or tag CoNtAiNs \"py\" aNd kind iN [1, fAlSe, NuLl]) \r\n"
        )
        compiled = compile_filter(expression)
        self.assertTrue(
            compiled.matches(
                {"status": "closed", "flag": True, "tag": "rust", "kind": 2}
            )
        )
        self.assertFalse(
            compiled.matches(
                {"status": "open", "flag": False, "tag": "rust", "kind": 2}
            )
        )

    def test_single_and_double_quoted_strings_with_escapes(self) -> None:
        double_quoted = r'msg == "a\\b\"c\'d\ne\tf"'
        single_quoted = r"msg == 'a\\b\"c\'d\ne\tf'"
        expected_record = {"msg": "a\\b\"c'd\ne\tf"}

        self.assertTrue(evaluate_filter(double_quoted, expected_record))
        self.assertTrue(evaluate_filter(single_quoted, expected_record))

    def test_numeric_literals_preserve_int_and_float_values(self) -> None:
        self.assertTrue(evaluate_filter("a == 0 AND b == 42 AND c == -7", {"a": 0, "b": 42, "c": -7}))
        self.assertTrue(evaluate_filter("x == 3.14 AND y == -0.5", {"x": 3.14, "y": -0.5}))

    def test_reserved_keywords_rejected_as_field_identifiers(self) -> None:
        cases = [
            ("true == 1", 0),
            ("user.in == 1", 5),
            ("user.NULL == null", 5),
            ("and == 1", 0),
        ]
        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    compile_filter(expression)
                self.assertEqual(ctx.exception.offset, expected_offset)

    def test_lexical_errors_report_exact_offset(self) -> None:
        cases = [
            ('x == "unterminated', 5),
            ("x == 'unterminated", 5),
            (r'x == "bad\q"', 9),
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == -a", 5),
            ("x == 3.", 6),
            ("x == 3.a", 6),
            ("x == @", 5),
            ("x == 1\u00a0", 6),
        ]
        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    compile_filter(expression)
                self.assertIsInstance(ctx.exception, FilterError)
                self.assertEqual(ctx.exception.offset, expected_offset)
                self.assertTrue(ctx.exception.message)


class TestGrammarAndPrecedence(unittest.TestCase):
    def test_operator_precedence_not_over_and_over_or(self) -> None:
        # Parsed as: (a == 1) OR ((NOT (b == 1)) AND (c == 1))
        expression = "a == 1 OR NOT b == 1 AND c == 1"
        self.assertTrue(evaluate_filter(expression, {"a": 1, "b": 1, "c": 0}))
        self.assertTrue(evaluate_filter(expression, {"a": 0, "b": 0, "c": 1}))
        self.assertFalse(evaluate_filter(expression, {"a": 0, "b": 1, "c": 1}))

    def test_parentheses_override_precedence(self) -> None:
        expression = "NOT (a == 1 OR b == 1) AND c == 1"
        self.assertTrue(evaluate_filter(expression, {"a": 0, "b": 0, "c": 1}))
        self.assertFalse(evaluate_filter(expression, {"a": 1, "b": 0, "c": 1}))

    def test_chained_not_is_right_recursive(self) -> None:
        self.assertTrue(evaluate_filter("NOT NOT x == 1", {"x": 1}))
        self.assertFalse(evaluate_filter("NOT NOT NOT x == 1", {"x": 1}))

    def test_left_associativity_of_and_and_or(self) -> None:
        # Left-associative AND: ((a == 0 AND b < 1) AND c < 1) short-circuits on a == 0.
        self.assertFalse(
            evaluate_filter(
                "a == 0 AND b < 1 AND c < 1",
                {"a": 1, "b": "bad", "c": "bad"},
            )
        )
        # Left-associative OR: ((a == 1 OR b < 1) OR c < 1) short-circuits on a == 1.
        self.assertTrue(
            evaluate_filter(
                "a == 1 OR b < 1 OR c < 1",
                {"a": 1, "b": "bad", "c": "bad"},
            )
        )

    def test_dotted_field_paths_and_in_lists(self) -> None:
        self.assertTrue(
            evaluate_filter("user.profile.age in [18, 21, 30]", {"user": {"profile": {"age": 21}}})
        )
        self.assertFalse(evaluate_filter("user.role in []", {"user": {"role": "admin"}}))

    def test_deeply_nested_expressions_avoid_recursion_limit(self) -> None:
        depth = 1500
        nested_parens = "(" * depth + "x == 1" + ")" * depth
        self.assertTrue(evaluate_filter(nested_parens, {"x": 1}))

        chained_not = "NOT " * depth + "x == 1"
        self.assertTrue(evaluate_filter(chained_not, {"x": 1}))

    def test_syntax_errors_report_exact_offset(self) -> None:
        cases = [
            ("", 0),
            ("   ", 3),
            ("x ==", 4),
            ("NOT", 3),
            ("x == 1 AND", 10),
            ("x == [1]", 5),
            ("x in 1", 5),
            ("x in [1,]", 8),
            ("(x == 1", 7),
            ("x in [1, 2", 10),
            ("x == 1 y", 7),
            ("x == 1 )", 7),
            ("user. == 1", 6),
            ("user.1 == 2", 5),
            ("x contains [1]", 11),
            ("x in [1 2]", 8),
        ]
        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    compile_filter(expression)
                self.assertEqual(ctx.exception.offset, expected_offset)


if __name__ == "__main__":
    unittest.main()
