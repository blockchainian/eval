import unittest

from filter_dsl import FilterSyntaxError, compile_filter, evaluate


class LexicalTests(unittest.TestCase):
    def test_accept_mixed_case_keywords_and_ascii_whitespace(self) -> None:
        expression = (
            "\tNoT _a1 == FaLsE\r\nAnD user.Name CoNtAiNs 'Jo' "
            "aNd flag iN [NuLl, TrUe] oR missing == 0 "
        )
        record = {"_a1": True, "user": {"Name": "Joan"}, "flag": True}

        self.assertIs(evaluate(expression, record), True)

    def test_keep_identifier_case_and_keyword_prefixes(self) -> None:
        record = {"and1": {"not_null": 2}, "ORder": 1}

        self.assertTrue(evaluate("and1.not_null == 2 AND ORder == 1", record))
        self.assertFalse(evaluate("order == 1", record))

    def test_decode_escapes_in_both_quote_styles(self) -> None:
        for quote in ("'", '"'):
            with self.subTest(quote=quote):
                literal = quote + r"""a\\b\"c\'d\ne\tf""" + quote
                self.assertTrue(evaluate(f"x == {literal}", {"x": "a\\b\"c'd\ne\tf"}))

        self.assertTrue(evaluate("x == ''", {"x": ""}))

    def test_read_numbers(self) -> None:
        for literal, value in (
            ("0", 0),
            ("42", 42),
            ("-7", -7),
            ("3.14", 3.14),
            ("-0.5", -0.5),
            ("9007199254740993", 9007199254740993),
        ):
            with self.subTest(literal=literal):
                self.assertIs(evaluate(f"x=={literal}", {"x": value}), True)

    def test_report_invalid_characters_and_literals(self) -> None:
        for expression, position in (
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == - 2", 5),
            ("x == 3.", 6),
            ("x == 'abc", 9),
            ('x == "abc', 9),
            (r"x == 'a\q'", 7),
            (r'x == "\r"', 6),
            ("x == '猫' @", 9),
            ("x\v== 1", 1),
            ("x == 1\u00a0", 6),
            ("é == 1", 0),
            ("x == ١", 5),
        ):
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as error:
                    compile_filter(expression)

                self.assertEqual(error.exception.position, position)


class GrammarTests(unittest.TestCase):
    def test_parse_literal_lists(self) -> None:
        self.assertFalse(evaluate("x in []", {"x": 1}))
        self.assertTrue(evaluate("x in [1]", {"x": 1}))

        for value in ("a,b", -3, 0.5, True, None):
            with self.subTest(value=value):
                self.assertTrue(evaluate("x in ['a,b', -3, 0.5, true, null]", {"x": value}))

    def test_reject_reserved_path_segments(self) -> None:
        for word in ("and", "OR", "Not", "iN", "contains", "True", "FALSE", "null"):
            with self.subTest(word=word):
                with self.assertRaises(FilterSyntaxError) as error:
                    compile_filter(f"user.{word} == 1")

                self.assertEqual(error.exception.position, 5)

    def test_report_unexpected_token_or_end(self) -> None:
        for expression, position in (
            ("", 0),
            (" \t\n\r", 4),
            ("()", 1),
            ("NOT ", 4),
            ("x", 1),
            ("user..age == 2", 5),
            ("x == ", 5),
            ("x == y", 5),
            ("x == [1]", 5),
            ("x contains []", 11),
            ("x in 1", 5),
            ("x in [1,]", 8),
            ("x in [[1]]", 6),
            ("x in [1 2]", 8),
            ("x in [1", 7),
            ("(x == 1", 7),
            ("x == 1)", 6),
            ("x == 1 y == 2", 7),
            ("x == 1 AND", 10),
            ("x == 1 OR )", 10),
        ):
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as error:
                    compile_filter(expression)

                self.assertEqual(error.exception.position, position)


class PrecedenceTests(unittest.TestCase):
    def test_apply_not_before_and_and_before_or(self) -> None:
        record = {"a": 1, "b": 0, "c": 0}

        self.assertFalse(evaluate("NOT a == 1 AND b == 1", record))
        self.assertTrue(evaluate("a == 1 OR b == 1 AND c == 1", record))
        self.assertFalse(evaluate("((a == 1 OR b == 1) AND c == 1)", record))

    def test_chain_negations(self) -> None:
        self.assertTrue(evaluate("NOT NOT x == 1", {"x": 1}))
        self.assertFalse(evaluate("NOT NOT NOT (x == 1)", {"x": 1}))

    def test_evaluate_boolean_chains_left_to_right(self) -> None:
        record = {"a": True, "b": False, "c": None}

        self.assertFalse(evaluate("a == true AND b == true AND c > 0", record))
        self.assertTrue(evaluate("b == true OR a == true OR c > 0", record))
