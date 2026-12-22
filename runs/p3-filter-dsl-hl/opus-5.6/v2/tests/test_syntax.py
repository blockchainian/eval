import copy
import unittest

from filter_dsl import FilterError, FilterSyntaxError, compile_filter, evaluate_filter


class SyntaxTestCase(unittest.TestCase):
    def assert_syntax_errors(self, cases: list[tuple[str, int]]) -> None:
        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as raised:
                    compile_filter(expression)

                self.assertEqual(raised.exception.offset, expected_offset)
                self.assertTrue(raised.exception.message)


class KeywordTests(SyntaxTestCase):
    def test_keywords_are_case_insensitive(self) -> None:
        record = {"a": 1, "tags": ["x"], "on": True, "off": False, "none": None}
        expressions = [
            "a == 1 and a == 1",
            "a == 2 oR a == 1",
            "nOt a == 2",
            "a In [1]",
            "tags CONTAINS 'x'",
            "tags contains 'x'",
            "on == TRUE",
            "off == False",
            "none == NULL",
        ]

        for expression in expressions:
            with self.subTest(expression=expression):
                self.assertIs(evaluate_filter(expression, record), True)

    def test_keywords_are_reserved_in_field_paths(self) -> None:
        self.assert_syntax_errors(
            [
                ("and == 1", 0),
                ("Or == 1", 0),
                ("in == 1", 0),
                ("contains == 1", 0),
                ("TRUE == 1", 0),
                ("false == 1", 0),
                ("Null == 1", 0),
                ("not == 1", 4),
                ("user.in == 1", 5),
                ("user.null == 1", 5),
            ]
        )

    def test_identifiers_may_start_with_a_keyword(self) -> None:
        self.assertTrue(evaluate_filter("order == 1 AND in_stock == 2", {"order": 1, "in_stock": 2}))


class StringLiteralTests(SyntaxTestCase):
    def test_strings_are_decoded(self) -> None:
        cases = [
            ("'plain'", "plain"),
            ('"plain"', "plain"),
            ("''", ""),
            ("'say \"hi\"'", 'say "hi"'),
            ('"it\'s"', "it's"),
            (r"'a\\b'", "a\\b"),
            (r"'a\"b'", 'a"b'),
            (r'"a\"b"', 'a"b'),
            (r"'a\'b'", "a'b"),
            (r"'a\nb'", "a\nb"),
            (r"'a\tb'", "a\tb"),
            (r"'\\n'", "\\n"),
            ("'数据'", "数据"),
        ]

        for source, expected_text in cases:
            with self.subTest(source=source):
                self.assertTrue(evaluate_filter(f"text == {source}", {"text": expected_text}))

    def test_unterminated_string_is_reported_at_opening_quote(self) -> None:
        self.assert_syntax_errors(
            [("x == 'abc", 5), ('x == "abc\'', 5), ("x == '", 5), ("x == 'abc\\", 5), (r"x == 'a\'", 5)]
        )

    def test_invalid_escape_is_reported_at_backslash(self) -> None:
        self.assert_syntax_errors([(r"x == 'ab\q'", 8), (r'x == "\r"', 6), (r"x == '\\\x'", 8)])


class NumericLiteralTests(SyntaxTestCase):
    def test_numbers_are_decoded(self) -> None:
        cases: list[tuple[str, int | float]] = [
            ("0", 0),
            ("42", 42),
            ("-7", -7),
            ("3.14", 3.14),
            ("-0.5", -0.5),
        ]

        for source, expected_number in cases:
            with self.subTest(source=source):
                self.assertTrue(evaluate_filter(f"n == {source}", {"n": expected_number}))

    def test_integer_literals_keep_exact_precision(self) -> None:
        self.assertFalse(evaluate_filter("n == 9007199254740993", {"n": 9007199254740992}))
        self.assertTrue(evaluate_filter("n == 9007199254740993.0", {"n": 9007199254740992}))

    def test_malformed_numbers(self) -> None:
        self.assert_syntax_errors(
            [
                ("x == -", 5),
                ("x == -a", 5),
                ("x == - 1", 5),
                ("x == -.5", 5),
                ("x == 3.", 6),
                ("x == -12.a", 8),
                ("x == .5", 5),
                ("x == 1.2.3", 8),
                ("x == +1", 5),
                ("x == ١", 5),
            ]
        )

    def test_integer_beyond_the_conversion_limit_is_a_syntax_error(self) -> None:
        self.assert_syntax_errors([("x == " + "9" * 5000, 5)])


class CharacterTests(SyntaxTestCase):
    def test_ascii_whitespace_is_ignored(self) -> None:
        self.assertTrue(evaluate_filter("\t a\r\n.\tb ==\n1 ", {"a": {"b": 1}}))
        self.assertTrue(evaluate_filter("a==1AND b==2", {"a": 1, "b": 2}))

    def test_unexpected_characters(self) -> None:
        self.assert_syntax_errors(
            [
                ("x = 1", 2),
                ("x =", 2),
                ("x ! 1", 2),
                ("!x == 1", 0),
                ("x === 1", 4),
                ("x == 1 && y == 2", 7),
                ("x @ 1", 2),
                ("x\u00a0== 1", 1),
                ("x\f== 1", 1),
                ("é == 1", 0),
            ]
        )


class GrammarErrorTests(SyntaxTestCase):
    def test_missing_operands(self) -> None:
        self.assert_syntax_errors(
            [
                ("", 0),
                (" \t\n", 3),
                ("x", 1),
                ("x ==", 4),
                ("x ==  ", 6),
                ("== 1", 0),
                ("x == 1 AND", 10),
                ("x == 1 OR OR y == 1", 10),
                ("AND x == 1", 0),
                ("NOT", 3),
                ("()", 1),
                ("x.", 2),
                ("x..y == 1", 2),
                (".x == 1", 0),
                ("x NOT IN [1]", 2),
            ]
        )

    def test_wrong_operand_kinds(self) -> None:
        self.assert_syntax_errors(
            [
                ("x == [1]", 5),
                ("x < [1]", 4),
                ("x contains ['a']", 11),
                ("x in 1", 5),
                ("x in 'abc'", 5),
                ("x == y", 5),
                ("1 == x", 0),
                ("x in [y]", 6),
                ("x in [[1]]", 6),
            ]
        )

    def test_malformed_lists(self) -> None:
        self.assert_syntax_errors(
            [("x in [1,]", 8), ("x in [,1]", 6), ("x in [1 2]", 8), ("x in [", 6), ("x in [1", 7), ("x in [1,", 8)]
        )

    def test_unbalanced_parentheses(self) -> None:
        self.assert_syntax_errors(
            [
                ("(x == 1", 7),
                ("((x == 1)", 9),
                ("(x == 1 AND y == 2", 18),
                ("(x == 1]", 7),
                ("x == 1)", 6),
                ("(x == 1))", 8),
            ]
        )

    def test_trailing_tokens(self) -> None:
        self.assert_syntax_errors(
            [("x == 1 y", 7), ("x == 1 2", 7), ("x == 1 NOT y == 2", 7), ("x == 1 (y == 2)", 7), ("x in [1] ]", 9)]
        )

    def test_earliest_error_is_reported(self) -> None:
        self.assert_syntax_errors([("x y 'unterminated", 2)])


class SyntaxErrorObjectTests(unittest.TestCase):
    def test_error_shares_the_common_base(self) -> None:
        with self.assertRaises(FilterError):
            compile_filter("")

    def test_error_survives_copying(self) -> None:
        copied_error = copy.copy(FilterSyntaxError("Broken", 3))

        self.assertEqual((copied_error.message, copied_error.offset), ("Broken", 3))
        self.assertEqual(str(copied_error), "Broken at offset 3")


if __name__ == "__main__":
    unittest.main()
