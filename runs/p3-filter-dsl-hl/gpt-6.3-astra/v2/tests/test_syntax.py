import unittest
from itertools import product

from filter_dsl import FilterError, FilterSyntaxError, compile_filter, evaluate


class LexicalTests(unittest.TestCase):
    def test_keywords_ignore_case_and_ascii_whitespace(self) -> None:
        source = (
            "\tNoT active == fAlSe\r\nAnD active In [TrUe, NuLl] "
            "aNd name CoNtAiNs 'A' oR other == 1 "
        )
        self.assertTrue(evaluate(source, {"active": True, "name": "Ada"}))
        self.assertFalse(evaluate(source, {"active": False, "name": "Ada"}))

    def test_identifiers_preserve_case_and_allow_keyword_prefixes(self) -> None:
        source = "_And2 . trueValue . or_else == 1"
        record = {"_And2": {"trueValue": {"or_else": 1}}}
        self.assertTrue(evaluate(source, record))
        self.assertFalse(evaluate(source.lower(), record))

    def test_escapes_in_both_quote_styles(self) -> None:
        for quote in ("'", '"'):
            with self.subTest(quote=quote):
                encoded = r"""\\\"\'\n\t"""
                source = f"x == {quote}{encoded}{quote}"
                self.assertTrue(evaluate(source, {"x": "\\\"'\n\t"}))

    def test_empty_and_multilingual_strings(self) -> None:
        self.assertTrue(evaluate("""x == '' AND y == "café 🐍" """, {"x": "", "y": "café 🐍"}))

    def test_numbers(self) -> None:
        cases = [
            ("0", 0), ("0042", 42), ("-7", -7), ("3.14", 3.14),
            ("-0.5", -0.5), ("9007199254740993", 9007199254740993),
        ]
        for literal, number in cases:
            with self.subTest(literal=literal):
                self.assertTrue(evaluate(f"x == {literal}", {"x": number}))


class GrammarTests(unittest.TestCase):
    def test_precedence_and_parentheses(self) -> None:
        for a, b, c in product((False, True), repeat=3):
            with self.subTest(a=a, b=b, c=c):
                record = {"a": a, "b": b, "c": c}
                self.assertIs(
                    evaluate("a == true OR NOT b == true AND c == true", record),
                    a or (not b and c),
                )
                self.assertIs(
                    evaluate("((a == true OR NOT b == true) AND c == true)", record),
                    (a or not b) and c,
                )
                self.assertIs(
                    evaluate("NOT (a == true OR (b == true AND c == true))", record),
                    not (a or (b and c)),
                )

    def test_chained_negation(self) -> None:
        self.assertTrue(evaluate("NOT NOT x == 1", {"x": 1}))
        self.assertFalse(evaluate("NOT NOT NOT x == 1", {"x": 1}))

    def test_boolean_chains_short_circuit_from_left_to_right(self) -> None:
        record = {"a": True, "b": False, "bad": None}
        self.assertFalse(evaluate("a == true AND b == true AND bad < 1", record))
        self.assertTrue(evaluate("b == true OR a == true OR bad < 1", record))

    def test_lists_accept_zero_or_more_scalars(self) -> None:
        self.assertFalse(evaluate("x in [ ]", {"x": None}))
        self.assertTrue(evaluate("x in [1]", {"x": 1}))
        for value in ("a", -2, 3.5, True, None):
            with self.subTest(value=value):
                self.assertTrue(evaluate("x in ['a', -2, 3.5, true, null]", {"x": value}))


class SyntaxErrorTests(unittest.TestCase):
    def assert_invalid(self, source: str, offset: int) -> None:
        with self.subTest(source=source):
            with self.assertRaises(FilterSyntaxError) as caught:
                compile_filter(source)

            error = caught.exception
            self.assertIsInstance(error, FilterError)
            self.assertIsInstance(error.message, str)
            self.assertTrue(error.message.strip())
            self.assertEqual(error.offset, offset)

    def test_lexical_errors(self) -> None:
        for source, offset in [
            ("x == 'abc", 9), ('x == "abc', 9), (r"x == 'a\q'", 7),
            (r'x == "\r"', 6), ("x = 1", 2), ("x ! 1", 2),
            ("x == -", 5), ("x == - 1", 5), ("x == 3.", 6),
            ("x == .5", 5), ("x == +1", 5), ("x == 1e3", 6),
            ("x == ٣", 5), ("é == 1", 0), ("x == '🐍' @", 9),
            ("x\v== 1", 1), ("x\f== 1", 1), ("x\u00a0== 1", 1),
        ]:
            self.assert_invalid(source, offset)

    def test_reserved_path_segments(self) -> None:
        for word in ("And", "OR", "nOt", "IN", "contains", "TRUE", "false", "Null"):
            self.assert_invalid(f"user.{word} == 1", 5)
        self.assert_invalid("true == 1", 0)

    def test_missing_operands_and_delimiters(self) -> None:
        for source in (
            "", " \r\n\t", "x", "x.", "x == ", "x contains", "x in", "NOT",
            "x == 1 and", "x == 1 OR ", "(x == 1", "x in [", "x in [1", "x in [1,",
        ):
            self.assert_invalid(source, len(source))

    def test_unexpected_tokens(self) -> None:
        for source, offset in [
            ("()", 1), ("x..a == 1", 2), ("1 == x", 0), ("x 1", 2),
            ("x == y", 5), ("x in 1", 5), ("x in (1)", 5),
            ("x in [1,]", 8), ("x in [,1]", 6), ("x in [1 2]", 8),
            ("x in [[1]]", 6), ("x in [y]", 6), ("x == 1 y", 7),
            ("x == 1)", 6), ("x == 1 == 2", 7), ("x == 1 AND OR y == 2", 11),
        ]:
            self.assert_invalid(source, offset)

        for operator in ("==", "!=", "<", "<=", ">", ">=", "contains"):
            prefix = f"x {operator} "
            self.assert_invalid(prefix + "[1]", len(prefix))
