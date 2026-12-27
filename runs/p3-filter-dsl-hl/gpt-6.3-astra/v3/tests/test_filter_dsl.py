import unittest
from collections import UserDict

from filter_dsl import (
    CompiledFilter,
    FilterError,
    FilterEvaluationError,
    FilterSyntaxError,
    compile_filter,
    evaluate,
)


class FilterLiteralTests(unittest.TestCase):
    def test_keywords_ignore_case_and_ascii_whitespace(self) -> None:
        expression = "\tNoT a == FaLsE\nAnD b iN [NuLl, TrUe]\rOR c CoNtAiNs 'z' "
        self.assertTrue(evaluate(expression, {"a": True, "b": None}))

    def test_quoted_strings_decode_escapes(self) -> None:
        cases = (
            (r'''x == "a\\b\"c\'d\ne\t"''', "a\\b\"c'd\ne\t"),
            (r"""x == 'it\'s "quoted"'""", "it's \"quoted\""),
        )
        for expression, decoded in cases:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, {"x": decoded}))

    def test_signed_integer_and_fractional_literals(self) -> None:
        for literal, number in (("42", 42), ("-7", -7), ("3.14", 3.14), ("-0.5", -0.5)):
            with self.subTest(literal=literal):
                self.assertTrue(evaluate(f"x == {literal}", {"x": number}))


class FilterSyntaxTests(unittest.TestCase):
    def assert_error_position(self, expression: str, position: int) -> None:
        with self.subTest(expression=expression):
            with self.assertRaises(FilterSyntaxError) as error:
                compile_filter(expression)

            self.assertIsInstance(error.exception, FilterError)
            self.assertTrue(error.exception.message)
            self.assertEqual(error.exception.position, position)

    def test_lexical_error_positions(self) -> None:
        for expression, position in (
            ("x == 'abc", 9),
            (r"x == 'a\q'", 7),
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == 3.", 6),
            ("x == 'é' @", 9),
            ("é == 1", 0),
            ("x\v== 1", 1),
        ):
            self.assert_error_position(expression, position)

    def test_grammar_error_positions(self) -> None:
        for expression, position in (
            ("", 0),
            ("   ", 3),
            ("()", 1),
            ("a..b == 2", 2),
            ("x", 1),
            ("x == ", 5),
            ("x == y", 5),
            ("x == [1]", 5),
            ("x contains []", 11),
            ("x in 1", 5),
            ("x in [1,]", 8),
            ("x in [1 2]", 8),
            ("x in [1", 7),
            ("(x == 1", 7),
            ("x == 1 AND", 10),
            ("x == 1 OR y ==", 14),
            ("x == 1 2", 7),
            ("x == 1)", 6),
        ):
            self.assert_error_position(expression, position)

    def test_reserved_words_cannot_be_path_segments(self) -> None:
        for keyword in ("AND", "or", "Not", "IN", "contains", "TRUE", "false", "null"):
            self.assert_error_position(f"x.{keyword} == 1", 2)


class FilterLogicTests(unittest.TestCase):
    def test_precedence_and_grouping(self) -> None:
        record = {"x": 1}
        for expression, expected in (
            ("NOT x == 1 AND x == 2", False),
            ("x == 1 OR x == 2 AND x == 3", True),
            ("((x == 1 OR x == 2) AND x == 3)", False),
            ("NOT NOT x == 1", True),
        ):
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, record), expected)

    def test_chains_short_circuit_left_to_right(self) -> None:
        record = {"x": 1, "bad": None}
        self.assertFalse(evaluate("x == 1 AND x == 2 AND bad > 0", record))
        self.assertTrue(evaluate("x == 2 OR x == 1 OR bad > 0", record))

    def test_short_circuit_resumes_after_group(self) -> None:
        expression = "NOT (x == 1 OR bad > 0) OR y == 2"
        self.assertTrue(evaluate(expression, {"x": 1, "bad": None, "y": 2}))

    def test_deep_expressions(self) -> None:
        depth = 2000
        expression = "NOT (" * depth + " AND ".join(["x == 1"] * depth) + ")" * depth
        self.assertTrue(evaluate(expression, {"x": 1}))


class FilterComparisonTests(unittest.TestCase):
    def test_path_lookup_preserves_case_across_mappings(self) -> None:
        record = UserDict({"_User2": UserDict({"age": 21, "Age": 10})})
        self.assertTrue(evaluate("_User2.age >= 18", record))

    def test_missing_paths_are_distinct_from_null(self) -> None:
        for record in ({}, {"a": {}}, {"a": None}, {"a": [1]}):
            with self.subTest(record=record):
                self.assertFalse(evaluate("a.b == null", record))
                self.assertTrue(evaluate("a.b != null", record))
                self.assertFalse(evaluate("a.b > 0", record))
                self.assertFalse(evaluate("a.b in [null]", record))
                self.assertFalse(evaluate("a.b contains null", record))

    def test_present_null(self) -> None:
        record = {"a": {"b": None}}
        self.assertTrue(evaluate("a.b == null", record))
        self.assertFalse(evaluate("a.b != null", record))

    def test_strict_equality(self) -> None:
        for field, comparison, expected in (
            (True, "== 1", False),
            (False, "!= 0", True),
            (True, "== 1.0", False),
            (1, "== true", False),
            (1, "== 1.0", True),
            ("1", "== 1", False),
        ):
            with self.subTest(field=field, comparison=comparison):
                self.assertIs(evaluate(f"x {comparison}", {"x": field}), expected)

    def test_numeric_and_string_ordering(self) -> None:
        for field, comparison, expected in (
            (2, "< 2.0", False),
            (2.0, "<= 2", True),
            ("b", "> 'a'", True),
            ("a", ">= 'b'", False),
        ):
            with self.subTest(comparison=comparison):
                self.assertIs(evaluate(f"x {comparison}", {"x": field}), expected)

    def test_membership_uses_strict_equality(self) -> None:
        self.assertFalse(evaluate("x in []", {"x": 1}))
        self.assertFalse(evaluate("x in [1, 0.0]", {"x": False}))
        self.assertTrue(evaluate("x in [true, '2', null, 2.0]", {"x": 2}))

    def test_containment_uses_substrings_or_strict_element_equality(self) -> None:
        self.assertTrue(evaluate("x contains 'bc'", {"x": "abcd"}))
        self.assertFalse(evaluate("x contains 1", {"x": [True]}))
        self.assertTrue(evaluate("x contains 2", {"x": (None, 2.0)}))

    def test_invalid_operand_types(self) -> None:
        for field, comparison in (
            (True, "> 0"),
            (1, "< false"),
            (None, "<= 0"),
            ("1", ">= 1"),
            ([], "< 1"),
            ({}, "> 1"),
            ("123", "contains 1"),
            (1, "contains 1"),
            (False, "contains false"),
            (None, "contains null"),
            ({}, "contains 'key'"),
        ):
            with self.subTest(field=field, comparison=comparison):
                with self.assertRaises(FilterEvaluationError) as error:
                    evaluate(f"x {comparison}", {"x": field})

                self.assertIsInstance(error.exception, FilterError)
                self.assertTrue(error.exception.message)


class CompiledFilterTests(unittest.TestCase):
    def test_compiled_filter_is_immutable(self) -> None:
        query = compile_filter("score in [5, 8]")
        with self.assertRaises((AttributeError, TypeError)):
            query.matches = None

    def test_reuse_across_records_and_iterators(self) -> None:
        query = compile_filter("score >= 5")
        records = [{"score": 8}, {}, {"score": 5}]

        self.assertIsInstance(query, CompiledFilter)
        self.assertTrue(query.matches(records[0]))
        self.assertFalse(query.matches(records[1]))
        self.assertEqual(query.filter(iter(records)), [records[0], records[2]])

    def test_evaluation_error_does_not_affect_reuse(self) -> None:
        query = compile_filter("score > 0")
        with self.assertRaises(FilterEvaluationError):
            query.matches({"score": None})

        self.assertTrue(query.matches({"score": 1}))
