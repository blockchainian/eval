import unittest

from filter_dsl import FilterError, FilterSyntaxError, compile_filter, evaluate


class LiteralTests(unittest.TestCase):
    def test_strings_decode_escapes_in_both_quote_styles(self) -> None:
        for quote in ('"', "'"):
            with self.subTest(quote=quote):
                literal = quote + r"""a\\b\"c\'d\ne\tf""" + quote
                self.assertTrue(evaluate(f"x == {literal}", {"x": "a\\b\"c'd\ne\tf"}))
                self.assertTrue(evaluate(f"x == {quote}{quote}", {"x": ""}))

    def test_numbers(self) -> None:
        for literal, value in [
            ("0", 0), ("042", 42), ("-7", -7), ("3.14", 3.14),
            ("-0.5", -0.5), ("9007199254740993", 9007199254740993),
        ]:
            with self.subTest(literal=literal):
                self.assertTrue(evaluate(f"x == {literal}", {"x": value}))

    def test_mixed_case_keywords_and_case_sensitive_identifiers(self) -> None:
        expression = (
            "\t_NoT2 .OrElse iN [NuLL, TrUe, 2, 'abc']\r\n"
            "AnD nOt active == FaLsE oR title CoNtAiNs 'OR'"
        )
        self.assertTrue(evaluate(expression, {"_NoT2": {"OrElse": None}, "active": True}))
        self.assertTrue(evaluate(expression, {"title": "WORD"}))
        self.assertFalse(evaluate(expression, {"_not2": {"OrElse": True}}))


class SyntaxErrorTests(unittest.TestCase):
    def check_offsets(self, *cases: str) -> None:
        for marked in cases:
            before, after = marked.split("|")
            with self.subTest(expression=marked):
                with self.assertRaises(FilterSyntaxError) as caught:
                    compile_filter(before + after)

                error = caught.exception
                self.assertIsInstance(error, FilterError)
                self.assertTrue(error.message)
                self.assertEqual(error.offset, len(before))
                self.assertEqual(error.position, len(before))

    def test_lexical_errors(self) -> None:
        self.check_offsets(
            'x == "open|', "x == 'open|", r"x == 'a|\q'", r'x == "a|\r"',
            "x |= 1", "x |! 1", "x == |-", "x == |-a", "x == 3|.",
            "x == |+1", "x == |.5", "x == 2|e3", "x == '🙂' |@", "x|\v== 1",
            "|é == 1", "x == |١",
        )

    def test_reserved_words_cannot_name_fields(self) -> None:
        for word in ("And", "OR", "nOt", "in", "contains", "TRUE", "false", "Null"):
            self.check_offsets(f"x.|{word} == 1")

    def test_missing_operands_and_invalid_comparisons(self) -> None:
        self.check_offsets(
            "|", " \n\t|", "not |", "x|", "x == |", "x == 1 and |",
            "x == 1 or |)", "x.|.y == 1", "x.|", "|1 == 1", "x == |other",
            "x == |[1]", "x contains |[1]", "x in |1", "x < |nullx",
            "x == 1 |y == 2", "x == 1 |== 2", "x == 1 |)", "(|)", "(x == 1|",
        )

    def test_invalid_lists(self) -> None:
        self.check_offsets(
            "x in [|", "x in [1|", "x in [1,|]", "x in [|,1]",
            "x in [1 |2]", "x in [|[1]]", "x in [|other]", "x in [1, |",
        )


class BooleanLogicTests(unittest.TestCase):
    def test_precedence_and_grouping(self) -> None:
        record = {"a": True, "b": False, "c": False}
        for expression, expected in [
            ("a == true OR b == true AND c == true", True),
            ("(a == true OR b == true) AND c == true", False),
            ("NOT b == true AND c == true", False),
            ("NOT (b == true AND c == true)", True),
            ("NOT NOT (a == true AND (b == true OR NOT c == true))", True),
        ]:
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, record), expected)

    def test_chains_short_circuit_left_to_right(self) -> None:
        record = {"x": 1}
        for expression, expected in [
            ("x == 1 AND x == 2 AND x contains 1", False),
            ("x == 2 OR x == 1 OR x contains 1", True),
            ("x == 2 AND x < null OR x == 1", True),
            ("x == 1 OR x < null AND x == 2", True),
        ]:
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, record), expected)
