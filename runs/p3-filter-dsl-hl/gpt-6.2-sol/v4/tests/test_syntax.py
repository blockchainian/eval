import unittest

from filter_dsl import FilterError, FilterSyntaxError, compile_filter, evaluate


class SyntaxTestCase(unittest.TestCase):
    def assertSyntaxError(self, expression: str, offset: int) -> None:
        with self.assertRaises(FilterSyntaxError) as caught:
            compile_filter(expression)

        error = caught.exception
        self.assertIsInstance(error, FilterError)
        self.assertEqual(error.offset, offset)
        self.assertIsInstance(error.message, str)
        self.assertTrue(error.message)


class LexerTests(SyntaxTestCase):
    def test_keywords_ignore_case_and_whitespace(self) -> None:
        expression = "\t\r\n nOt flag == FaLsE aNd (x iN [NuLl, TrUe] oR s cOnTaInS 'x') "
        self.assertTrue(evaluate(expression, {"flag": True, "x": None, "s": ""}))
        self.assertTrue(evaluate(expression, {"flag": True, "x": True, "s": ""}))
        self.assertTrue(evaluate(expression, {"flag": True, "x": False, "s": "ax"}))
        self.assertFalse(evaluate(expression, {"flag": False, "x": None, "s": "ax"}))

    def test_identifiers_are_case_sensitive_and_match_whole_tokens(self) -> None:
        expression = "_And2.or_else == true"
        self.assertTrue(evaluate(expression, {"_And2": {"or_else": True}}))
        self.assertFalse(evaluate(expression, {"_and2": {"or_else": True}}))

    def test_single_and_double_quotes_support_each_escape(self) -> None:
        for quote in ("'", '"'):
            with self.subTest(quote=quote):
                expression = "x == " + quote + r"""a\\b\"c\'d\ne\tf""" + quote
                self.assertTrue(evaluate(expression, {"x": "a\\b\"c'd\ne\tf"}))

    def test_empty_and_non_ascii_strings(self) -> None:
        self.assertTrue(evaluate("x == ''", {"x": ""}))
        self.assertTrue(evaluate("x == 'café 🍎'", {"x": "café 🍎"}))

    def test_decimal_and_integer_literals(self) -> None:
        for literal, value in (
            ("0", 0),
            ("42", 42),
            ("-7", -7),
            ("3.14", 3.14),
            ("-0.5", -0.5),
            ("0042", 42),
            ("9007199254740993", 9007199254740993),
        ):
            with self.subTest(literal=literal):
                self.assertTrue(evaluate(f"x == {literal}", {"x": value}))

        self.assertFalse(evaluate("x == 9007199254740993.0", {"x": 9007199254740993}))

    def test_lexical_error_offsets(self) -> None:
        for expression, offset in (
            ("x == 'abc", 9),
            ('x == "abc', 9),
            ("x == 'abc\\", 10),
            (r"x == 'a\q'", 7),
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == - 1", 5),
            ("x == 3.", 6),
            ("x == @", 5),
            ("x == '🍎' @", 9),
            ("x\u00a0== 1", 1),
            ("x\v== 1", 1),
            ("é == 1", 0),
            ("x == ١", 5),
        ):
            with self.subTest(expression=expression):
                self.assertSyntaxError(expression, offset)


class GrammarTests(SyntaxTestCase):
    def test_precedence_and_nested_parentheses(self) -> None:
        record = {"a": 1, "b": 0, "c": 0}
        for expression, expected in (
            ("a == 1 or b == 1 and c == 1", True),
            ("(a == 1 or b == 1) and c == 1", False),
            ("not a == 1 and b == 1", False),
            ("not (a == 1 and b == 1)", True),
            ("((a == 1 or (b == 1 and c == 1)))", True),
            ("not not a == 1", True),
            ("not not not a == 1", False),
        ):
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, record), expected)

    def test_boolean_chains_match_explicit_left_grouping(self) -> None:
        for operator, final in (("and", "a == 1"), ("or", "a == 0")):
            for a in (0, 1):
                for b in (0, 1):
                    with self.subTest(operator=operator, a=a, b=b):
                        record = {"a": a, "b": b}
                        first_pair = f"a == 1 {operator} b == 1"
                        self.assertIs(
                            evaluate(f"{first_pair} {operator} {final}", record),
                            evaluate(f"({first_pair}) {operator} {final}", record),
                        )

    def test_paths_and_scalar_lists(self) -> None:
        expression = "user . profile . age in [0, -2.5, 'old', false, null]"
        for age in (0, -2.5, "old", False, None):
            with self.subTest(age=age):
                self.assertTrue(evaluate(expression, {"user": {"profile": {"age": age}}}))

        self.assertFalse(evaluate("user.profile.age in []", {"user": {"profile": {"age": 0}}}))

    def test_reserved_keywords_are_rejected_inside_paths(self) -> None:
        for keyword in ("aNd", "oR", "nOt", "iN", "cOnTaInS", "TrUe", "FaLsE", "nUlL"):
            with self.subTest(keyword=keyword):
                self.assertSyntaxError(f"x.{keyword} == 1", 2)

    def test_grammar_error_offsets(self) -> None:
        for expression, offset in (
            ("", 0),
            (" \t\n\r", 4),
            ("x", 1),
            ("x ==", 4),
            ("x == ", 5),
            ("x == y", 5),
            ("== 1", 0),
            ("not", 3),
            ("x == 1 and", 10),
            ("x == 1 or )", 10),
            ("x. == 1", 3),
            ("x == [1]", 5),
            ("x contains []", 11),
            ("x in 1", 5),
            ("x in [1,]", 8),
            ("x in [,1]", 6),
            ("x in [[1]]", 6),
            ("x in [1 2]", 8),
            ("x in [1", 7),
            ("(x == 1", 7),
            ("()", 1),
            ("x == 1)", 6),
            ("x == 1 2", 7),
            ("x == 1e2", 6),
        ):
            with self.subTest(expression=expression):
                self.assertSyntaxError(expression, offset)
