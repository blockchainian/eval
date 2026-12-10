"""Lexical behaviour of the filter DSL, observed through the public API."""

import unittest

from filter_dsl import FilterError, FilterSyntaxError, compile_filter, evaluate


class TestWhitespace(unittest.TestCase):
    def test_ignores_ascii_whitespace_between_tokens(self) -> None:
        expression = "\t x \n==\r\n 1 \t"

        self.assertTrue(evaluate(expression, {"x": 1}))
        self.assertFalse(evaluate(expression, {"x": 2}))

    def test_tokens_need_no_whitespace(self) -> None:
        self.assertTrue(evaluate("x==1", {"x": 1}))
        self.assertTrue(evaluate("x!=1", {"x": 2}))
        self.assertTrue(evaluate("(x>=1)AND(y<2)", {"x": 1, "y": 1}))
        self.assertTrue(evaluate('x in["a","b"]', {"x": "b"}))


class TestIdentifiers(unittest.TestCase):
    def test_accepts_letters_digits_and_underscores(self) -> None:
        cases = [
            ("_ == 1", {"_": 1}),
            ("_a1 == 1", {"_a1": 1}),
            ("A_B_9 == 1", {"A_B_9": 1}),
            ("camelCase == 1", {"camelCase": 1}),
        ]

        for expression, record in cases:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, record))

    def test_identifiers_starting_with_a_keyword_are_plain_identifiers(self) -> None:
        cases = [
            ("android == 1", {"android": 1}),
            ("nullable == null", {"nullable": None}),
            ("order == 1", {"order": 1}),
            ("index == 1", {"index": 1}),
            ("notes == 1", {"notes": 1}),
            ("true_value == true", {"true_value": True}),
            ("falsey == false", {"falsey": False}),
            ("container contains 1", {"container": [1]}),
        ]

        for expression, record in cases:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, record))

    def test_identifiers_are_case_sensitive(self) -> None:
        self.assertFalse(evaluate("Name == 1", {"name": 1}))
        self.assertTrue(evaluate("Name == 1", {"Name": 1}))


class TestKeywordCase(unittest.TestCase):
    def test_logical_keywords_match_case_insensitively(self) -> None:
        record = {"x": 1, "y": 2}
        cases = [
            ("x == 1 AND y == 2", True),
            ("x == 1 and y == 2", True),
            ("x == 1 AnD y == 2", True),
            ("x == 2 OR y == 2", True),
            ("x == 2 or y == 2", True),
            ("x == 2 oR y == 2", True),
            ("NOT x == 1", False),
            ("not x == 1", False),
            ("nOt x == 1", False),
        ]

        for expression, expected in cases:
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, record), expected)

    def test_operator_keywords_match_case_insensitively(self) -> None:
        record = {"x": 1, "tags": ["a"]}
        cases = [
            "x IN [1]",
            "x in [1]",
            "x In [1]",
            'tags CONTAINS "a"',
            'tags contains "a"',
            'tags CoNtAiNs "a"',
        ]

        for expression in cases:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, record))

    def test_literal_keywords_match_case_insensitively(self) -> None:
        cases = [
            ("x == true", {"x": True}),
            ("x == TRUE", {"x": True}),
            ("x == True", {"x": True}),
            ("x == false", {"x": False}),
            ("x == FALSE", {"x": False}),
            ("x == False", {"x": False}),
            ("x == null", {"x": None}),
            ("x == NULL", {"x": None}),
            ("x == Null", {"x": None}),
        ]

        for expression, record in cases:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, record))


class TestStringLiterals(unittest.TestCase):
    def test_accepts_double_and_single_quotes(self) -> None:
        cases = [
            ('x == "hello"', "hello"),
            ("x == 'hello'", "hello"),
            ('x == ""', ""),
            ("x == ''", ""),
            ('x == "with space"', "with space"),
            ('x == "AND or NOT"', "AND or NOT"),
            ("x == \"it's\"", "it's"),
            ("x == 'say \"hi\"'", 'say "hi"'),
        ]

        for expression, value in cases:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, {"x": value}))

    def test_decodes_escape_sequences_in_both_quote_styles(self) -> None:
        cases = [
            (r'x == "a\\b"', "a\\b"),
            (r"x == 'a\\b'", "a\\b"),
            (r'x == "say \"hi\""', 'say "hi"'),
            (r"x == 'say \"hi\"'", 'say "hi"'),
            (r"x == 'it\'s'", "it's"),
            (r'x == "it\'s"', "it's"),
            (r'x == "a\nb"', "a\nb"),
            (r"x == 'a\nb'", "a\nb"),
            (r'x == "a\tb"', "a\tb"),
            (r"x == 'a\tb'", "a\tb"),
            (r'x == "\\\"\'\n\t"', "\\\"'\n\t"),
        ]

        for expression, value in cases:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, {"x": value}))

    def test_escapes_do_not_match_their_raw_spelling(self) -> None:
        self.assertFalse(evaluate(r'x == "a\nb"', {"x": "a\\nb"}))
        self.assertFalse(evaluate(r'x == "a\tb"', {"x": "a\\tb"}))
        self.assertFalse(evaluate(r'x == "a\\b"', {"x": "a\\\\b"}))

    def test_escaped_backslash_before_closing_quote_ends_the_string(self) -> None:
        self.assertTrue(evaluate(r'x == "a\\" AND y == 1', {"x": "a\\", "y": 1}))


class TestNumericLiterals(unittest.TestCase):
    def test_matches_integer_and_float_values(self) -> None:
        cases = [
            ("x == 0", 0),
            ("x == 42", 42),
            ("x == -7", -7),
            ("x == 3.14", 3.14),
            ("x == -0.5", -0.5),
            ("x == 0.0", 0.0),
            ("x == 007", 7),
            ("x == -0", 0),
            ("x==-1", -1),
            ("x == 10.25", 10.25),
        ]

        for expression, value in cases:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, {"x": value}))

    def test_rejects_different_numbers(self) -> None:
        cases = [
            ("x == 42", 41),
            ("x == -7", 7),
            ("x == 3.14", 3.15),
            ("x == -0.5", 0.5),
        ]

        for expression, value in cases:
            with self.subTest(expression=expression):
                self.assertFalse(evaluate(expression, {"x": value}))

    def test_int_and_float_literals_compare_across_numeric_types(self) -> None:
        cases = [
            ("x == 1", 1, int, True),
            ("x == 1", 1.0, float, True),
            ("x == 1.0", 1, int, True),
            ("x == 1.0", 1.0, float, True),
            ("x == -2", -2.0, float, True),
            ("x == -2.0", -2, int, True),
            ("x == 1.5", 1, int, False),
        ]

        for expression, value, value_type, expected in cases:
            with self.subTest(expression=expression, value=value):
                self.assertIs(type(value), value_type)
                self.assertIs(evaluate(expression, {"x": value}), expected)

    def test_integer_literal_keeps_full_int_precision(self) -> None:
        big = 9007199254740993

        self.assertIs(type(big), int)
        self.assertTrue(evaluate("x == 9007199254740993", {"x": big}))
        self.assertFalse(evaluate("x == 9007199254740993", {"x": big - 1}))

    def test_numeric_literals_are_not_booleans(self) -> None:
        self.assertFalse(evaluate("x == 1", {"x": True}))
        self.assertFalse(evaluate("x == 0", {"x": False}))
        self.assertFalse(evaluate("x == 1.0", {"x": True}))
        self.assertFalse(evaluate("x == 0.0", {"x": False}))

    def test_negative_literals_order_correctly(self) -> None:
        self.assertTrue(evaluate("x < -1", {"x": -2}))
        self.assertFalse(evaluate("x < -1", {"x": 0}))
        self.assertTrue(evaluate("x >= -0.5", {"x": -0.5}))


class TestLexicalErrors(unittest.TestCase):
    def test_reports_exact_positions(self) -> None:
        cases = [
            # Unterminated strings point at the opening quote.
            ('x == "abc', 5),
            ("x == 'abc", 5),
            ('x == "abc AND y == 1', 5),
            (r'x == "abc\"', 5),
            ("x == 'it\"s", 5),
            ('"abc', 0),
            # Invalid escapes point at the backslash.
            (r'x == "a\q"', 7),
            (r"x == 'a\x'", 7),
            (r'x == "\r"', 6),
            (r'x == "ok\\\b"', 10),
            # A lone '=' or '!' points at that character.
            ("x = 1", 2),
            ("x =", 2),
            ("x ! 1", 2),
            ("!x == 1", 0),
            ("x == 1 AND y = 2", 13),
            # A '-' not followed by a digit points at the '-'.
            ("x == -a", 5),
            ("x == -", 5),
            ("x == - 1", 5),
            ("x == -.5", 5),
            # A number with a trailing dot points at the dot.
            ("x == 3.", 6),
            ("x == 3.x", 6),
            ("x == 3. ", 6),
            ("x == -12.", 8),
            # Any other unexpected character points at that character.
            ("x == @", 5),
            ("@x == 1", 0),
            ("x # 1", 2),
            ("x == 1 $", 7),
            ("x == 1;", 6),
            ("x == 1 & y == 2", 7),
            ("x == 1 | y == 2", 7),
            ("x == {}", 5),
        ]

        for expression, position in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as context:
                    compile_filter(expression)

                self.assertEqual(context.exception.position, position)

    def test_lexical_errors_are_filter_errors_with_messages(self) -> None:
        with self.assertRaises(FilterError) as context:
            evaluate('x == "abc', {"x": "abc"})

        error = context.exception
        self.assertIsInstance(error, FilterSyntaxError)
        self.assertIsInstance(error.message, str)
        self.assertTrue(error.message)
        self.assertEqual(str(error), f"{error.message} at position 5")


if __name__ == "__main__":
    unittest.main()
