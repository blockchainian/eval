"""Tests for lexical analysis, grammar, precedence, and syntax error positions."""

from __future__ import annotations

import unittest

from filter_dsl import (
    FilterError,
    FilterEvaluationError,
    FilterSyntaxError,
    compile_filter,
    evaluate_filter,
)


class TestLexicalBehavior(unittest.TestCase):
    """Lexical rules for keywords, literals, whitespace, and error offsets."""

    def test_case_insensitive_keywords_and_identifiers(self) -> None:
        record = {
            "android": "ok",
            "order": 3,
            "nullable": None,
            "in_stock": True,
            "_flag_2": False,
            "tags": ["alpha", "beta"],
            "note": "hello world",
        }
        cases = [
            ("android == 'ok' and order > 1", True),
            ("android == 'ok' AnD order > 1", True),
            ("order == 99 oR in_stock == TRUE", True),
            ("NoT _flag_2 == TrUe", True),
            ("order In [1, 3, 5]", True),
            ("note CoNtAiNs 'world'", True),
            ("nullable == NuLl", True),
            ("in_stock == FaLsE", False),
        ]

        for expr, expected in cases:
            with self.subTest(expr=expr):
                self.assertIs(evaluate_filter(expr, record), expected)

    def test_ascii_whitespace_handling(self) -> None:
        record = {"a": 1, "b": "hi"}
        expr = " \t\n\r a \t == \n 1 \r\n AND \t ( b == 'hi' ) \n "
        self.assertTrue(evaluate_filter(expr, record))

    def test_string_literals_and_escapes(self) -> None:
        cases = [
            ('s == ""', "", True),
            ("s == ''", "", True),
            (r's == "a\\b"', "a\\b", True),
            (r's == "say \"hi\""', 'say "hi"', True),
            (r"s == 'it\'s'", "it's", True),
            (r's == "line1\nline2\tend"', "line1\nline2\tend", True),
            ("s == 'a\"b'", 'a"b', True),
            ('s == "a\'b"', "a'b", True),
            (r"s == '\n\t\\\'\"'", "\n\t\\'\"", True),
        ]

        for expr, value, expected in cases:
            with self.subTest(expr=expr):
                self.assertIs(evaluate_filter(expr, {"s": value}), expected)

    def test_numeric_literals_int_and_float(self) -> None:
        cases = [
            ("n == 0", 0, True),
            ("n == -0", 0, True),
            ("n == 42", 42, True),
            ("n == -7", -7, True),
            ("n == 3.14", 3.14, True),
            ("n == -0.5", -0.5, True),
            ("n < -0.25", -0.5, True),
            ("n >= 0.0", 0, True),
        ]

        for expr, value, expected in cases:
            with self.subTest(expr=expr):
                self.assertIs(evaluate_filter(expr, {"n": value}), expected)

    def test_lexical_errors_with_exact_positions(self) -> None:
        cases = [
            ('x == "unterminated', 5),
            ("x == 'unterminated", 5),
            ('x == "trailing\\', 5),
            (r'x == "bad\xescape"', 9),
            (r"x == 'bad\rescape'", 9),
            ("x = 1", 2),
            ("x ! 1", 2),
            ("!x == 1", 0),
            ("x == -", 5),
            ("x == -a", 5),
            ("x == 3.", 6),
            ("x == -3.", 7),
            ("x == 3.a", 6),
            ("x == @", 5),
            ("x == 1 $", 7),
            ("x == 1\u00a0", 6),
            ("x == 1\x0b", 6),
            ("x == 1\x0c", 6),
        ]

        for expr, expected_pos in cases:
            with self.subTest(expr=expr):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    compile_filter(expr)
                self.assertIsInstance(ctx.exception, FilterError)
                self.assertEqual(ctx.exception.position, expected_pos)
                self.assertTrue(ctx.exception.message)


class TestGrammarAndPrecedence(unittest.TestCase):
    """Grammar structure, operator precedence, associativity, and syntax errors."""

    def test_precedence_not_over_and_over_or(self) -> None:
        # True OR (False AND False) == True; if OR bound tighter it would be False
        self.assertTrue(
            evaluate_filter("a == 1 OR b == 2 AND c == 3", {"a": 1, "b": 0, "c": 0})
        )
        # Parentheses override precedence: (True OR False) AND False == False
        self.assertFalse(
            evaluate_filter("(a == 1 OR b == 2) AND c == 3", {"a": 1, "b": 0, "c": 0})
        )
        # NOT binds tighter than AND: (NOT False) AND False == False
        self.assertFalse(
            evaluate_filter("NOT a == 1 AND b == 2", {"a": 0, "b": 0})
        )
        # Parentheses override NOT: NOT (False AND False) == True
        self.assertTrue(
            evaluate_filter("NOT (a == 1 AND b == 2)", {"a": 0, "b": 0})
        )

    def test_chained_not_and_nested_parentheses(self) -> None:
        record = {"a": 1, "b": 2}
        self.assertTrue(evaluate_filter("NOT NOT a == 1", record))
        self.assertFalse(evaluate_filter("NOT NOT NOT a == 1", record))
        self.assertTrue(evaluate_filter("(((a == 1)) AND ((NOT (b == 3))))", record))

    def test_left_associativity_of_and_and_or(self) -> None:
        # Left-to-right evaluation with short-circuiting confirms left-associativity:
        # ((a == 0 AND bad < 1) AND bad2 < 1) stops at a == 0 without evaluating bad < 1.
        record = {"a": 0, "bad": "not-a-number", "bad2": None}
        self.assertFalse(
            evaluate_filter("a == 1 AND bad < 1 AND bad2 < 1", record)
        )
        # ((a == 0 OR bad < 1) OR bad2 < 1) stops at a == 0 without evaluating bad < 1.
        self.assertTrue(
            evaluate_filter("a == 0 OR bad < 1 OR bad2 < 1", record)
        )
        # When the first operand does not short-circuit, the second is evaluated before the third.
        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("a == 0 AND bad < 1 AND a == 99", record)

    def test_dotted_paths_and_in_lists(self) -> None:
        record = {"user": {"profile": {"age": 30, "role": "admin"}}}
        self.assertTrue(
            evaluate_filter(
                "user.profile.age in [10, 20, 30] AND user.profile.role in ['admin', null, true]",
                record,
            )
        )
        self.assertFalse(evaluate_filter("user.profile.age in []", record))

    def test_syntax_errors_with_exact_positions(self) -> None:
        cases = [
            ("", 0),
            ("   \t\n ", 6),
            ("x ==", 4),
            ("x <", 3),
            ("x in", 4),
            ("x contains", 10),
            ("a == 1 AND", 10),
            ("a == 1 OR", 9),
            ("NOT", 3),
            ("x == [1]", 5),
            ("x != [1]", 5),
            ("x < [1]", 4),
            ("x contains [1]", 11),
            ("x in 1", 5),
            ('x in "abc"', 5),
            ("x in true", 5),
            ("x in null", 5),
            ("x in [1,]", 8),
            ("x in [1, 2,]", 11),
            ("x in [1 2]", 8),
            ("x in [1, 2", 10),
            ("(a == 1", 7),
            ("((a == 1)", 9),
            ("a == 1 b == 2", 7),
            ("a == 1 )", 7),
            ("x == 1.2.3", 8),
            ("x == .5", 5),
            ("a. == 1", 3),
            (".a == 1", 0),
            ("a..b == 1", 2),
            ("and == 1", 0),
            ("user.or == 1", 5),
            ("user.NOT == 1", 5),
            ("user.in == 1", 5),
            ("user.contains == 1", 5),
            ("user.true == 1", 5),
            ("user.false == 1", 5),
            ("user.null == 1", 5),
            ("x", 1),
            ("()", 1),
        ]

        for expr, expected_pos in cases:
            with self.subTest(expr=expr):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    compile_filter(expr)
                self.assertEqual(ctx.exception.position, expected_pos)


if __name__ == "__main__":
    unittest.main()
