"""Lexical and grammar behavior, observed through the public API."""

import unittest

from filter_dsl import FilterError, FilterSyntaxError, compile_filter, evaluate


class SyntaxTestCase(unittest.TestCase):
    def assert_syntax_errors(self, expected_offsets: dict[str, int]) -> None:
        for expression, expected_offset in expected_offsets.items():
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as caught:
                    compile_filter(expression)

                self.assertEqual(caught.exception.offset, expected_offset)
                self.assertTrue(caught.exception.message)

    def assert_matches(self, expression: str, record: dict[str, object]) -> None:
        with self.subTest(expression=expression, record=record):
            self.assertIs(evaluate(expression, record), True)

    def assert_does_not_match(self, expression: str, record: dict[str, object]) -> None:
        with self.subTest(expression=expression, record=record):
            self.assertIs(evaluate(expression, record), False)


class LexerTests(SyntaxTestCase):
    def test_ignores_ascii_whitespace(self) -> None:
        self.assert_matches("\t x\n==\r1 ", {"x": 1})
        self.assert_matches("x==1", {"x": 1})

    def test_rejects_other_whitespace(self) -> None:
        self.assert_syntax_errors({"x\u00a0== 1": 1, "x ==\f1": 4})

    def test_keywords_are_case_insensitive(self) -> None:
        self.assert_matches("NoT x == TRUE aNd y iN [NULL, False]", {"x": 1, "y": None})
        self.assert_matches("x == 1 oR x Contains 'a'", {"x": "cat"})

    def test_keywords_are_reserved_in_field_paths(self) -> None:
        self.assert_syntax_errors(
            {"in == 1": 0, "True == 1": 0, "null == 1": 0, "user.Contains == 1": 5}
        )

    def test_identifiers_may_start_with_a_keyword(self) -> None:
        self.assert_matches("order == 1 and _in2 == 2", {"order": 1, "_in2": 2})

    def test_string_quotes(self) -> None:
        self.assert_matches("""x == "it's" """, {"x": "it's"})
        self.assert_matches("""x == 'say "hi"'""", {"x": 'say "hi"'})
        self.assert_matches("x == ''", {"x": ""})

    def test_string_escapes(self) -> None:
        for quote in ("'", '"'):
            expression = "x == " + quote + r"\\ \" \' \n \t" + quote
            self.assert_matches(expression, {"x": "\\ \" ' \n \t"})

    def test_unterminated_strings_report_the_opening_quote(self) -> None:
        self.assert_syntax_errors({"x == 'abc": 5, 'x == "abc\'': 5, "x == 'abc\\": 5, "x == 'a\\'": 5})

    def test_invalid_escapes_report_the_backslash(self) -> None:
        self.assert_syntax_errors({r"x == 'ab\r'": 8, r'x == "\x41"': 6})

    def test_number_literals(self) -> None:
        for literal, number in {
            "0": 0,
            "42": 42,
            "-7": -7,
            "007": 7,
            "3.14": 3.14,
            "-0.5": -0.5,
        }.items():
            self.assert_matches(f"x == {literal}", {"x": number})

    def test_integer_literals_keep_full_precision(self) -> None:
        self.assert_does_not_match("x == 9007199254740993", {"x": 9007199254740992})

    def test_malformed_numbers(self) -> None:
        self.assert_syntax_errors(
            {
                "x == -": 5,
                "x == - 1": 5,
                "x == -a": 5,
                "x == 3.": 6,
                "x == 3.a": 6,
                "x == .5": 5,
                "x == 1.2.3": 8,
                "x == 1abc": 6,
                "x == " + "9" * 5000: 5,
            }
        )

    def test_lone_operator_characters(self) -> None:
        self.assert_syntax_errors({"x = 1": 2, "x ! 1": 2, "x === 1": 4, "x =": 2, "!x == 1": 0})

    def test_unexpected_characters(self) -> None:
        self.assert_syntax_errors({"x == 1 @": 7, "x & y": 2, "\u00e9 == 1": 0, "x == \u0661": 5})


class PrecedenceTests(SyntaxTestCase):
    def test_and_binds_tighter_than_or(self) -> None:
        record: dict[str, object] = {"a": 1, "b": 0, "c": 0}

        self.assert_matches("a == 1 or b == 1 and c == 1", record)
        self.assert_does_not_match("(a == 1 or b == 1) and c == 1", record)

    def test_not_binds_tighter_than_and_and_or(self) -> None:
        self.assert_does_not_match("not a == 1 and b == 1", {"a": 0, "b": 0})
        self.assert_matches("not (a == 1 and b == 1)", {"a": 0, "b": 0})
        self.assert_matches("not a == 1 or b == 1", {"a": 1, "b": 1})
        self.assert_does_not_match("not (a == 1 or b == 1)", {"a": 1, "b": 1})

    def test_chained_not(self) -> None:
        self.assert_matches("not not x == 1", {"x": 1})
        self.assert_does_not_match("NOT NOT NOT x == 1", {"x": 1})

    def test_chained_and_and_or_evaluate_left_to_right(self) -> None:
        # "bad < 1" would raise if it were evaluated before the first operand.
        self.assert_does_not_match("a == 0 and bad < 1 and bad < 2", {"a": 1, "bad": None})
        self.assert_matches("a == 1 or bad < 1 or bad < 2", {"a": 1, "bad": None})
        self.assert_matches("a == 0 and bad < 1 or a == 1", {"a": 1, "bad": None})

    def test_long_chains(self) -> None:
        self.assert_matches(" or ".join(["x == 0"] * 5000 + ["x == 1"]), {"x": 1})

    def test_nested_parentheses(self) -> None:
        self.assert_matches("((a == 1) and ((b == 1 or (b == 2))))", {"a": 1, "b": 2})


class GrammarErrorTests(SyntaxTestCase):
    def test_empty_input(self) -> None:
        self.assert_syntax_errors({"": 0, " \t\n": 3})

    def test_missing_operands(self) -> None:
        self.assert_syntax_errors(
            {
                "x": 1,
                "x ==": 4,
                "x == ": 5,
                "x in": 4,
                "== 1": 0,
                "x 1": 2,
                "not": 3,
                "x == 1 and": 10,
                "x == 1 or or y == 1": 10,
                "and x == 1": 0,
                "()": 1,
            }
        )

    def test_malformed_field_paths(self) -> None:
        self.assert_syntax_errors({"a. == 1": 3, "a..b == 1": 2, ".a == 1": 0, "a.1 == 1": 2})

    def test_wrong_operand_kinds(self) -> None:
        self.assert_syntax_errors(
            {
                "x == [1]": 5,
                "x < [1]": 4,
                "x contains ['a']": 11,
                "x in 1": 5,
                "x in 'abc'": 5,
                "x == y": 5,
                "x in [y]": 6,
                "x in [[1]]": 6,
                "1 == x": 0,
            }
        )

    def test_malformed_lists(self) -> None:
        self.assert_syntax_errors({"x in [1,]": 8, "x in [,1]": 6, "x in [1 2]": 8, "x in [1,,2]": 8})

    def test_unclosed_groups(self) -> None:
        self.assert_syntax_errors({"(x == 1": 7, "((x == 1)": 9, "x in [1": 7, "x in [": 6, "x in [1,": 8})

    def test_trailing_tokens(self) -> None:
        self.assert_syntax_errors({"x == 1 2": 7, "x == 1)": 6, "x == 1 y == 2": 7, "x == 1 == 1": 7})

    def test_reports_the_earliest_error(self) -> None:
        self.assert_syntax_errors({"x == [1] @": 5})

    def test_error_belongs_to_the_common_base(self) -> None:
        with self.assertRaises(FilterError) as caught:
            compile_filter("x = 1")

        self.assertIn("offset 2", str(caught.exception))


if __name__ == "__main__":
    unittest.main()
