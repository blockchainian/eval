"""Lexical behavior: whitespace, keywords, literals, and lexical error offsets."""

import unittest

from filter_dsl import FilterSyntaxError, evaluate_filter


class WhitespaceTests(unittest.TestCase):
    def test_ascii_whitespace_between_tokens_is_ignored(self) -> None:
        expression = " \t\r\nuser\t.\nage\r>=\t18 \n"

        self.assertTrue(evaluate_filter(expression, {"user": {"age": 18}}))

    def test_whitespace_is_optional_around_punctuation(self) -> None:
        expression = "(a==-7)AND(b in[1,2])"

        self.assertTrue(evaluate_filter(expression, {"a": -7, "b": 2}))


class IdentifierTests(unittest.TestCase):
    def test_identifier_shapes(self) -> None:
        for identifier in ("x", "_", "_private", "camelCase", "snake_case_2", "X9"):
            with self.subTest(identifier=identifier):
                self.assertTrue(evaluate_filter(f"{identifier} == 1", {identifier: 1}))

    def test_identifiers_are_case_sensitive(self) -> None:
        self.assertFalse(evaluate_filter("Name == 1", {"name": 1}))

    def test_keyword_prefixed_names_are_identifiers(self) -> None:
        for identifier in ("android", "order", "nothing", "index", "contains_all", "nullable"):
            with self.subTest(identifier=identifier):
                self.assertTrue(evaluate_filter(f"{identifier} == 1", {identifier: 1}))


class KeywordTests(unittest.TestCase):
    def test_keywords_match_in_any_case(self) -> None:
        record = {"n": 1, "text": "abc", "yes": True, "no": False, "none": None}
        expressions = (
            "n == 1 and n == 1",
            "n == 1 And n == 1",
            "n == 2 or n == 1",
            "n == 2 oR n == 1",
            "not n == 2",
            "Not n == 2",
            "n in [1]",
            "n IN [1]",
            "text contains 'b'",
            "text CONTAINS 'b'",
            "yes == true",
            "yes == TRUE",
            "no == false",
            "no == False",
            "none == null",
            "none == NULL",
        )

        for expression in expressions:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate_filter(expression, record))

    def test_keywords_are_reserved_in_field_paths(self) -> None:
        keywords = ("AND", "or", "In", "CONTAINS", "true", "False", "null", "not")

        for keyword in keywords:
            with self.subTest(keyword=keyword):
                with self.assertRaises(FilterSyntaxError) as caught:
                    evaluate_filter(f"x.{keyword} == 1", {})

                self.assertEqual(caught.exception.position, 2)


class StringLiteralTests(unittest.TestCase):
    def test_string_literals_decode_to_expected_text(self) -> None:
        cases: tuple[tuple[str, str], ...] = (
            ('""', ""),
            ("''", ""),
            ('"plain"', "plain"),
            ("'plain'", "plain"),
            ('"it\'s"', "it's"),
            ("'say \"hi\"'", 'say "hi"'),
            (r'"a\\b"', "a\\b"),
            (r'"a\"b"', 'a"b'),
            (r"'a\'b'", "a'b"),
            (r'"a\'b"', "a'b"),
            (r"'a\"b'", 'a"b'),
            (r'"a\nb"', "a\nb"),
            (r"'a\tb'", "a\tb"),
            (r"'\\n'", "\\n"),
            ("'AND ( # \xe9'", "AND ( # \xe9"),
        )

        for literal, expected_text in cases:
            with self.subTest(literal=literal):
                self.assertTrue(evaluate_filter(f"x == {literal}", {"x": expected_text}))


class NumericLiteralTests(unittest.TestCase):
    def test_numeric_literals_have_expected_values(self) -> None:
        cases: tuple[tuple[str, int | float], ...] = (
            ("0", 0),
            ("42", 42),
            ("-7", -7),
            ("007", 7),
            ("3.14", 3.14),
            ("-0.5", -0.5),
            ("10.250", 10.25),
        )

        for literal, expected_number in cases:
            with self.subTest(literal=literal):
                self.assertTrue(evaluate_filter(f"x == {literal}", {"x": expected_number}))

    def test_decimal_point_selects_float_over_int(self) -> None:
        # 2**53 + 1 is exact as an int but rounds to 2**53 as a float.
        record = {"x": 2**53}

        self.assertFalse(evaluate_filter("x == 9007199254740993", record))
        self.assertTrue(evaluate_filter("x == 9007199254740993.0", record))

    def test_integer_literal_with_5000_digits_compares_exactly(self) -> None:
        literal = "1" + "0" * 4999
        record = {"x": 10**4999}

        self.assertTrue(evaluate_filter(f"x == {literal}", record))
        self.assertTrue(evaluate_filter(f"x > -{literal}", record))
        self.assertFalse(evaluate_filter(f"x < {literal}", record))
        self.assertFalse(evaluate_filter(f"x == {literal[:-1]}1", record))


class LexicalErrorTests(unittest.TestCase):
    def assert_error_positions(self, cases: tuple[tuple[str, int], ...]) -> None:
        for expression, expected_position in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as caught:
                    evaluate_filter(expression, {})

                self.assertEqual(caught.exception.position, expected_position)

    def test_unterminated_string_points_at_opening_quote(self) -> None:
        self.assert_error_positions(
            (
                ("x == 'abc", 5),
                ('x == "abc', 5),
                ("x == '", 5),
                ("x == 'abc\"", 5),
                (r"x == 'abc\'", 5),
                ("x == 'abc\\", 5),
                ("x in ['a', 'b]", 11),
            )
        )

    def test_invalid_escape_points_at_backslash(self) -> None:
        self.assert_error_positions(
            (
                (r"x == 'a\q'", 7),
                (r'x == "\r"', 6),
                (r"x == '\\\x41'", 8),
                (r"x == 'ok\n\N'", 10),
            )
        )

    def test_lone_operator_characters_point_at_themselves(self) -> None:
        self.assert_error_positions(
            (
                ("x = 1", 2),
                ("x = = 1", 2),
                ("x ! 1", 2),
                ("x === 1", 4),
                ("!x == 1", 0),
                ("x =", 2),
                ("x !", 2),
            )
        )

    def test_minus_without_digit_points_at_minus(self) -> None:
        self.assert_error_positions(
            (
                ("x == -", 5),
                ("x == - 1", 5),
                ("x == -a", 5),
                ("x == -.5", 5),
                ("x == --1", 5),
            )
        )

    def test_trailing_dot_points_at_dot(self) -> None:
        self.assert_error_positions(
            (
                ("x == 3.", 6),
                ("x == -3.", 7),
                ("x == 3. ", 6),
                ("x == 3.a", 6),
                ("x in [3.]", 7),
            )
        )

    def test_unexpected_character_points_at_itself(self) -> None:
        self.assert_error_positions(
            (
                ("@", 0),
                ("x == 1 # note", 7),
                ("x == +1", 5),
                ("x & 1", 2),
                ("\xe9 == 1", 0),
                ("x\N{NO-BREAK SPACE}== 1", 1),
                ("x\f== 1", 1),
                ("x == \N{ARABIC-INDIC DIGIT ONE}", 5),
                ("x == 1\N{ARABIC-INDIC DIGIT TWO}", 6),
            )
        )

    def test_leftmost_error_is_reported(self) -> None:
        self.assert_error_positions(
            (
                ("x = 1 @", 2),
                ("x == ) @", 5),
                ("x == 1 y 'open", 7),
                ("x == @ AND )", 5),
            )
        )


if __name__ == "__main__":
    unittest.main()
