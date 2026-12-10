import unittest

from p3_filter_dsl import FilterError, FilterSyntaxError, compile_filter, evaluate
from p3_filter_dsl._parser import _Binary, _Comparison, _Not, _Parser


class LexicalTests(unittest.TestCase):
    def test_case_insensitive_keywords_and_ascii_whitespace(self) -> None:
        expression = "\r\n nOt enabled == FaLsE aNd name cOnTaInS 'x'\t oR key iN [TrUe, NuLl]"
        self.assertTrue(evaluate(expression, {"enabled": True, "name": "xyz"}))
        self.assertTrue(evaluate(expression, {"key": None}))
        self.assertFalse(evaluate(expression, {"enabled": False, "name": "xyz", "key": 1}))

    def test_both_quotes_support_all_escapes(self) -> None:
        for quote in ("'", '"'):
            with self.subTest(quote=quote):
                expression = "x == " + quote + r"""\\\"\'\n\t""" + quote
                self.assertTrue(evaluate(expression, {"x": "\\\"'\n\t"}))

    def test_numeric_literal_types_and_values(self) -> None:
        for source, expected in (
            ("0", 0), ("42", 42), ("-7", -7), ("3.14", 3.14), ("-0.5", -0.5)
        ):
            with self.subTest(source=source):
                comparison = _Parser("x == " + source)._parse()
                self.assertIsInstance(comparison, _Comparison)
                assert isinstance(comparison, _Comparison)
                self.assertIs(type(comparison.right), type(expected))
                self.assertEqual(comparison.right, expected)

    def test_large_integer_keeps_exact_precision(self) -> None:
        self.assertTrue(evaluate("x == 1" + "0" * 4500, {"x": 10 ** 4500}))

    def test_lexical_error_offsets(self) -> None:
        for source, offset in (
            ("x == 'abc", 9),
            ('x == "abc\\', 10),
            (r'x == "\q"', 6),
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == 3.", 6),
            ("x == @", 5),
            ("x == '猫' @", 9),
            ("x\u00a0== 1", 1),
            ("é == 1", 0),
        ):
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as caught:
                    compile_filter(source)
                self.assertEqual(caught.exception.offset, offset)
                self.assertIsInstance(caught.exception, FilterError)
                self.assertTrue(caught.exception.message)


class GrammarTests(unittest.TestCase):
    def test_not_and_or_precedence(self) -> None:
        self.assertTrue(evaluate("a == 1 OR b == 1 AND c == 1", {"a": 1, "c": 0}))
        self.assertFalse(evaluate("NOT a == 1 AND b == 1", {"a": 1, "b": 0}))

    def test_parentheses_and_chained_not(self) -> None:
        self.assertFalse(evaluate("(a == 1 OR (b == 1)) AND c == 1", {"a": 1, "c": 0}))
        self.assertTrue(evaluate("NOT NOT (a == 1 OR NOT (b == 2))", {"a": 1}))
        self.assertFalse(evaluate("NOT NOT NOT a == 1", {"a": 1}))
        self.assertIsInstance(_Parser("NOT NOT a == 1")._parse(), _Not)

    def test_and_and_or_are_left_associative(self) -> None:
        for operator in ("AND", "OR"):
            with self.subTest(operator=operator):
                tree = _Parser(f"a == 1 {operator} b == 1 {operator} c == 1")._parse()
                self.assertIsInstance(tree, _Binary)
                assert isinstance(tree, _Binary)
                self.assertIsInstance(tree.left, _Binary)
                self.assertIsInstance(tree.right, _Comparison)

    def test_dotted_path_and_lists(self) -> None:
        record = {"_user": {"profile": {"age2": 7}}}
        self.assertTrue(evaluate("_user.profile.age2 IN [false, 7.0, 'x', null]", record))
        self.assertFalse(evaluate("_user.profile.age2 IN []", record))

    def test_long_boolean_chains_and_deep_parentheses(self) -> None:
        self.assertTrue(evaluate(" AND ".join(["x == 1"] * 1500), {"x": 1}))
        self.assertTrue(evaluate("(" * 1500 + "NOT " * 1500 + "x == 1" + ")" * 1500, {"x": 1}))

    def test_grammar_error_offsets(self) -> None:
        for source, offset in (
            ("", 0),
            (" \t\r\n", 4),
            ("x", 1),
            ("x ==", 4),
            ("x == 1 AND", 10),
            ("x == [1]", 5),
            ("x in 1", 5),
            ("x in [1,]", 8),
            ("x in [1", 7),
            ("x in [[1]]", 6),
            ("(x == 1", 7),
            ("x == 1)", 6),
            ("x == 1 y", 7),
            ("x..y == 1", 2),
            ("x.aNd == 1", 2),
            ("TrUe == 1", 0),
            ("x == y", 5),
        ):
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as caught:
                    compile_filter(source)
                self.assertEqual(caught.exception.offset, offset)
