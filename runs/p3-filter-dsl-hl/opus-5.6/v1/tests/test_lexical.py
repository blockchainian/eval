import unittest

from filter_dsl import FilterSyntaxError, compile_filter, evaluate


class WhitespaceTests(unittest.TestCase):
    def test_ascii_whitespace_between_tokens_is_ignored(self) -> None:
        self.assertTrue(evaluate(" \t\r\nage\t==\r\n42 \n", {"age": 42}))

    def test_whitespace_around_operators_is_optional(self) -> None:
        self.assertTrue(evaluate("(age>=42)", {"age": 42}))


class KeywordTests(unittest.TestCase):
    def test_keywords_are_case_insensitive(self) -> None:
        record: dict[str, object] = {
            "age": 42,
            "tags": ["admin"],
            "active": True,
            "deleted": False,
            "email": None,
        }
        expressions = (
            "age == 42 aNd active == true",
            "age == 0 oR active == true",
            "nOt age == 0",
            "age iN [42]",
            "tags cOnTaInS 'admin'",
            "active == tRuE",
            "deleted == FaLsE",
            "email == NuLl",
        )

        for expression in expressions:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, record))

    def test_keywords_in_any_case_are_rejected_as_path_segments(self) -> None:
        keywords = ("aNd", "oR", "nOt", "iN", "cOnTaInS", "tRuE", "FaLsE", "NuLl")

        for keyword in keywords:
            with self.subTest(keyword=keyword):
                with self.assertRaises(FilterSyntaxError) as caught:
                    compile_filter(f"user.{keyword} == 1")

                self.assertEqual(caught.exception.offset, 5)

    def test_keyword_is_rejected_as_first_path_segment(self) -> None:
        with self.assertRaises(FilterSyntaxError) as caught:
            compile_filter("TrUe == 1")

        self.assertEqual(caught.exception.offset, 0)


class IdentifierTests(unittest.TestCase):
    def test_identifiers_allow_underscores_digits_and_keyword_prefixes(self) -> None:
        for identifier in ("_private", "field_2", "Name", "order", "nullable"):
            with self.subTest(identifier=identifier):
                self.assertTrue(evaluate(f"{identifier} == 1", {identifier: 1}))

    def test_identifiers_are_case_sensitive(self) -> None:
        self.assertFalse(evaluate("Name == 1", {"name": 1}))


class StringLiteralTests(unittest.TestCase):
    def test_string_literals_decode_to_their_text(self) -> None:
        cases = (
            ('"plain"', "plain"),
            ("'plain'", "plain"),
            ('""', ""),
            ('"it\'s"', "it's"),
            ("'say \"hi\"'", 'say "hi"'),
            (r'"a\\b"', "a\\b"),
            (r'"a\"b"', 'a"b'),
            (r'"a\'b"', "a'b"),
            (r"'a\'b'", "a'b"),
            (r"'a\"b'", 'a"b'),
            (r'"a\nb"', "a\nb"),
            (r'"a\tb"', "a\tb"),
            (r'"a\\nb"', "a\\nb"),
        )

        for literal, expected_text in cases:
            with self.subTest(literal=literal):
                self.assertTrue(evaluate(f"text == {literal}", {"text": expected_text}))


class NumericLiteralTests(unittest.TestCase):
    def test_numeric_literals_parse_to_their_value(self) -> None:
        cases: tuple[tuple[str, int | float], ...] = (
            ("0", 0),
            ("42", 42),
            ("-7", -7),
            ("3.14", 3.14),
            ("-0.5", -0.5),
        )

        for literal, expected_number in cases:
            with self.subTest(literal=literal):
                self.assertTrue(evaluate(f"amount == {literal}", {"amount": expected_number}))

    def test_literal_without_decimal_point_keeps_integer_precision(self) -> None:
        # 2**53 + 1 has no exact float representation.
        compiled = compile_filter("amount == 9007199254740993")

        self.assertTrue(compiled.matches({"amount": 9007199254740993}))
        self.assertFalse(compiled.matches({"amount": 9007199254740992}))

    def test_literal_with_decimal_point_has_float_precision(self) -> None:
        self.assertTrue(evaluate("amount == 9007199254740993.0", {"amount": 9007199254740992}))

    def test_five_thousand_digit_integer_is_parsed_exactly(self) -> None:
        compiled = compile_filter("amount == 1" + "0" * 4998 + "7")

        self.assertTrue(compiled.matches({"amount": 10**4999 + 7}))
        self.assertFalse(compiled.matches({"amount": 10**4999 + 8}))


class LexicalErrorTests(unittest.TestCase):
    def assert_syntax_error_offsets(self, cases: tuple[tuple[str, int], ...]) -> None:
        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as caught:
                    compile_filter(expression)

                self.assertEqual(caught.exception.offset, expected_offset)

    def test_unterminated_string_is_reported_at_opening_quote(self) -> None:
        self.assert_syntax_error_offsets(
            (
                ('name == "abc', 8),
                ("name == 'abc\"", 8),
                (r'name == "abc\"', 8),
            )
        )

    def test_invalid_escape_is_reported_at_backslash(self) -> None:
        self.assert_syntax_error_offsets(((r'name == "ab\q"', 11),))

    def test_lone_operator_character_is_reported_at_its_position(self) -> None:
        self.assert_syntax_error_offsets(
            (
                ("x = 1", 2),
                ("x ! 1", 2),
                ("x == -", 5),
                ("x == - 1", 5),
            )
        )

    def test_dot_without_fraction_digits_is_reported_at_dot(self) -> None:
        self.assert_syntax_error_offsets((("x == 3.", 6), ("x == 3.a", 6)))

    def test_unexpected_character_is_reported_at_its_position(self) -> None:
        self.assert_syntax_error_offsets(
            (
                ("x == @", 5),
                ("x == 1 & y == 2", 7),
                ("x\u00a0== 1", 1),
                ("x\f== 1", 1),
                ("\u00e9 == 1", 0),
                ("x == \u0663", 5),
            )
        )

    def test_grammar_error_is_reported_before_later_lexical_error(self) -> None:
        self.assert_syntax_error_offsets((("x y @", 2),))


if __name__ == "__main__":
    unittest.main()
