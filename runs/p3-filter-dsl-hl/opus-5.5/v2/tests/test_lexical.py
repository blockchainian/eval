"""Lexical syntax: keywords, literals, whitespace and lexical errors."""

import unittest

from filter_dsl import compile_filter, evaluate
from filter_dsl.nodes import Comparison
from filter_dsl.semantics import Operator

from tests.support import FilterTestCase


def literal_of(expression: str) -> object:
    tree = compile_filter(expression).tree
    assert isinstance(tree, Comparison)
    return tree.operand


class KeywordTest(FilterTestCase):
    def test_keywords_match_case_insensitively(self) -> None:
        record = {"a": 1, "b": 2, "tags": ["x"], "flag": True, "none": None}
        for expression in [
            "a == 1 and b == 2",
            "a == 1 AnD b == 2",
            "a == 9 or b == 2",
            "a == 9 Or b == 2",
            "not a == 9",
            "NoT a == 9",
            "a in [1]",
            "a In [1]",
            "tags contains 'x'",
            "tags CoNtAiNs 'x'",
            "flag == TRUE",
            "flag == True",
            "flag != FALSE",
            "none == NULL",
            "none == Null",
        ]:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, record))

    def test_keywords_are_reserved_as_field_names(self) -> None:
        self.assert_syntax_errors(
            [
                ("and == 1", 0),
                ("Null == 1", 0),
                ("user.in == 1", 5),
                ("user.TRUE == 1", 5),
                ("a.contains == 1", 2),
            ]
        )

    def test_keyword_prefixes_are_plain_identifiers(self) -> None:
        record = {"android": 1, "order": 2, "notes": 3, "inner": 4, "nullable": 5, "_x9": 6}
        for expression in [
            "android == 1",
            "order == 2",
            "notes == 3",
            "inner == 4",
            "nullable == 5",
            "_x9 == 6",
        ]:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, record))


class WhitespaceTest(FilterTestCase):
    def test_ascii_whitespace_is_ignored(self) -> None:
        self.assertTrue(evaluate(" \t\r\n a\n.\tb \r== \n1\t", {"a": {"b": 1}}))
        self.assertTrue(evaluate("a==1", {"a": 1}))

    def test_non_ascii_whitespace_is_rejected(self) -> None:
        self.assert_syntax_errors([("a == 1", 4), ("a　== 1", 1)])


class StringLiteralTest(FilterTestCase):
    def test_single_and_double_quoted_strings_with_escapes(self) -> None:
        cases = [
            ('x == "plain"', "plain"),
            ("x == 'plain'", "plain"),
            ('x == ""', ""),
            ('x == "it\'s"', "it's"),
            ("x == 'say \"hi\"'", 'say "hi"'),
            (r'x == "back\\slash"', "back\\slash"),
            (r'x == "q\"q"', 'q"q'),
            (r"x == 'q\'q'", "q'q"),
            (r"x == 'q\"q'", 'q"q'),
            (r'x == "q\'q"', "q'q"),
            (r'x == "line\nbreak"', "line\nbreak"),
            (r"x == 'tab\tstop'", "tab\tstop"),
            ('x == "a and b or not c"', "a and b or not c"),
            ('x == "  spaced  "', "  spaced  "),
        ]
        for expression, expected in cases:
            with self.subTest(expression=expression):
                self.assertEqual(literal_of(expression), expected)
                self.assertTrue(evaluate(expression, {"x": expected}))

    def test_string_errors_report_offsets(self) -> None:
        self.assert_syntax_errors(
            [
                ('x == "abc', 5),
                ("x == 'abc", 5),
                ("x == 'abc\"", 5),
                ('x == "abc\\', 5),
                ('x == "', 5),
                (r'x == "ab\q"', 8),
                (r"x == 'a\x'", 7),
                (r'x == "\r"', 6),
                (r'x == "ok" AND y == "\0"', 20),
            ]
        )


class NumberLiteralTest(FilterTestCase):
    def test_integers_and_floats(self) -> None:
        cases = [
            ("x == 0", 0, int),
            ("x == 42", 42, int),
            ("x == -7", -7, int),
            ("x == 007", 7, int),
            ("x == 3.14", 3.14, float),
            ("x == -0.5", -0.5, float),
            ("x == 10.0", 10.0, float),
        ]
        for expression, expected, kind in cases:
            with self.subTest(expression=expression):
                value = literal_of(expression)
                self.assertEqual(value, expected)
                self.assertIs(type(value), kind)

    def test_booleans_and_null_literals(self) -> None:
        for expression, expected in [("x == true", True), ("x == FALSE", False), ("x == null", None)]:
            with self.subTest(expression=expression):
                self.assertIs(literal_of(expression), expected)

    def test_list_literals_keep_types(self) -> None:
        tree = compile_filter("x in [1, -2.5, 'a', true, null]").tree
        assert isinstance(tree, Comparison)
        self.assertIs(tree.operator, Operator.IN)
        self.assertEqual(tree.operand, (1, -2.5, "a", True, None))
        self.assertEqual([type(item) for item in tree.operand], [int, float, str, bool, type(None)])

    def test_number_errors_report_offsets(self) -> None:
        self.assert_syntax_errors(
            [
                ("x == -", 5),
                ("x == - 1", 5),
                ("x == -a", 5),
                ("x == 3.", 6),
                ("x == 3.e", 6),
                ("x == -3.", 7),
                ("x in [1, 2.]", 10),
                ("x == .5", 5),
            ]
        )


class OperatorTokenTest(FilterTestCase):
    def test_lone_equals_and_bang_are_errors(self) -> None:
        self.assert_syntax_errors(
            [
                ("x = 1", 2),
                ("x =", 2),
                ("x ! 1", 2),
                ("x !", 2),
                ("x =! 1", 2),
                ("x == 1 AND y = 2", 13),
                ("!x == 1", 0),
            ]
        )

    def test_unexpected_characters_are_errors(self) -> None:
        self.assert_syntax_errors(
            [
                ("@", 0),
                ("x == 1 & y == 2", 7),
                ("x == 1 || y == 2", 7),
                ("x == {1}", 5),
                ("x == `a`", 5),
                ("x.é == 1", 2),
                ("x == 1;", 6),
            ]
        )


if __name__ == "__main__":
    unittest.main()
