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


class CompiledFilterTests(unittest.TestCase):
    def test_reuse_for_individual_records_and_a_generator(self) -> None:
        query = compile_filter("score >= 10 AND tag IN ['a', 'b']")
        records = [
            {"score": 10, "tag": "b"},
            {"score": 9, "tag": "a"},
            {"score": 11, "tag": "a"},
        ]

        self.assertIsInstance(query, CompiledFilter)
        self.assertTrue(query.matches(records[0]))
        self.assertFalse(query.matches(records[1]))
        matches = query.filter(record for record in records)
        self.assertEqual(matches, [records[0], records[2]])
        self.assertIs(matches[0], records[0])

    def test_compiled_filter_is_immutable(self) -> None:
        query = compile_filter("active == true")
        with self.assertRaises((AttributeError, TypeError)):
            setattr(query, "matches", None)


class FilterLiteralTests(unittest.TestCase):
    def test_keywords_ignore_case_and_allow_ascii_whitespace(self) -> None:
        expression = "\tNoT _id2 iN [FaLsE, nUlL]\nAnD name CoNtAiNs 'A'\rOr ok == TrUe"
        self.assertTrue(evaluate(expression, {"_id2": 2, "name": "Ada"}))

    def test_both_quote_styles_decode_escapes(self) -> None:
        record = {"text": "a\\b\"c'd\n\t"}
        for expression in (r"""text == 'a\\b\"c\'d\n\t'""", r'''text == "a\\b\"c\'d\n\t"'''):
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, record))

    def test_signed_numbers_preserve_precision(self) -> None:
        for literal, number in (
            ("9007199254740993", 9007199254740993),
            ("-7", -7),
            ("3.14", 3.14),
            ("-0.5", -0.5),
        ):
            with self.subTest(literal=literal):
                self.assertTrue(evaluate(f"x == {literal}", {"x": number}))


class FilterSyntaxTests(unittest.TestCase):
    def assert_syntax_error(self, expression: str, offset: int) -> None:
        with self.assertRaises(FilterSyntaxError) as caught:
            compile_filter(expression)

        self.assertIsInstance(caught.exception, FilterError)
        self.assertTrue(caught.exception.message)
        self.assertEqual(caught.exception.offset, offset)

    def test_lexical_error_offsets(self) -> None:
        for expression, offset in (
            ("x == 'abc", 5),
            (r'x == "a\q"', 7),
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == 3.", 6),
            ("x == 'é' @", 9),
            ("x\v== 1", 1),
            ("x == ١", 5),
        ):
            with self.subTest(expression=expression):
                self.assert_syntax_error(expression, offset)

    def test_grammar_error_offsets(self) -> None:
        for expression, offset in (
            ("", 0),
            (" \t\n", 3),
            ("x", 1),
            ("x ==", 4),
            ("x == 1 AND", 10),
            ("x == [1]", 5),
            ("x contains []", 11),
            ("x in 1", 5),
            ("x in [1,]", 8),
            ("x in [1 2]", 8),
            ("x in [1", 7),
            ("(x == 1", 7),
            ("()", 1),
            ("x == 1 y", 7),
            ("x == y", 5),
            ("user..age == 1", 5),
            ("user.AnD == 1", 5),
            ("true == true", 0),
        ):
            with self.subTest(expression=expression):
                self.assert_syntax_error(expression, offset)


class FilterLogicTests(unittest.TestCase):
    def test_precedence_and_grouping(self) -> None:
        record = {"a": 1, "b": 0, "c": 0}
        for expression, expected in (
            ("a == 1 OR b == 1 AND c == 1", True),
            ("NOT a == 1 AND b == 1", False),
            ("NOT ((a == 1 OR b == 1) AND c == 1)", True),
            ("NOT NOT a == 1", True),
        ):
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, record), expected)

    def test_chains_short_circuit_from_left_to_right(self) -> None:
        record = {"a": 1, "b": 0, "bad": None}
        self.assertFalse(evaluate("a == 1 AND b == 1 AND bad > 0", record))
        self.assertTrue(evaluate("b == 1 OR a == 1 OR bad > 0", record))

    def test_reached_operands_still_raise(self) -> None:
        record = {"a": 1, "bad": None}
        with self.assertRaises(FilterEvaluationError):
            evaluate("a == 1 AND bad > 0 AND a == 0", record)
        with self.assertRaises(FilterEvaluationError):
            evaluate("a == 0 OR bad > 0 OR a == 1", record)

    def test_deep_groups_and_long_chains(self) -> None:
        grouped = "NOT (" * 1500 + "x == 1" + ")" * 1500
        expression = grouped + " AND x == 1" * 1500
        self.assertTrue(evaluate(expression, {"x": 1}))


class FilterComparisonTests(unittest.TestCase):
    def test_path_resolution_uses_nested_mappings(self) -> None:
        record = UserDict({"user": UserDict({"profile": {"age": 21}})})
        self.assertTrue(evaluate("user.profile.age >= 18", record))

    def test_non_mapping_intermediate_is_missing(self) -> None:
        record = {"user": ["Ada"]}
        self.assertFalse(evaluate("user.name == null", record))

    def test_missing_is_distinct_from_null(self) -> None:
        for predicate, missing, present in (
            ("x == null", False, True),
            ("x != null", True, False),
            ("x IN [null]", False, True),
        ):
            with self.subTest(predicate=predicate):
                self.assertIs(evaluate(predicate, {}), missing)
                self.assertIs(evaluate(predicate, {"x": None}), present)

    def test_missing_skips_type_checks(self) -> None:
        self.assertFalse(evaluate("x > null", {}))
        self.assertFalse(evaluate("x contains 1", {}))

    def test_strict_equality(self) -> None:
        for field, predicate, expected in (
            (True, "x == 1", False),
            (False, "x != 0", True),
            (True, "x == 1.0", False),
            (1, "x == true", False),
            (1, "x == 1.0", True),
            ("1", "x == 1", False),
        ):
            with self.subTest(field=field, predicate=predicate):
                self.assertIs(evaluate(predicate, {"x": field}), expected)

    def test_ordering(self) -> None:
        for field, predicate, expected in (
            (2, "x < 2.0", False),
            (2.0, "x <= 2", True),
            ("beta", "x > 'alpha'", True),
            ("alpha", "x >= 'beta'", False),
        ):
            with self.subTest(predicate=predicate):
                self.assertIs(evaluate(predicate, {"x": field}), expected)

    def test_membership_uses_strict_equality(self) -> None:
        self.assertFalse(evaluate("x in []", {"x": 1}))
        self.assertFalse(evaluate("x in [1, null]", {"x": True}))
        self.assertTrue(evaluate("x in [false, 'a', 1.0]", {"x": 1}))

    def test_string_contains_uses_substrings(self) -> None:
        self.assertTrue(evaluate("x contains 'bc'", {"x": "abcd"}))
        self.assertFalse(evaluate("x contains 'BC'", {"x": "abcd"}))

    def test_sequence_contains_uses_strict_equality(self) -> None:
        self.assertFalse(evaluate("x contains 1", {"x": [True]}))
        self.assertTrue(evaluate("x contains 1", {"x": ("a", 1.0)}))

    def test_invalid_operand_types(self) -> None:
        for field, predicate in (
            (True, "x < 2"),
            (1, "x >= false"),
            (None, "x > 1"),
            ("a", "x <= 1"),
            ([], "x < 1"),
            ({}, "x > 1"),
            ("abc", "x contains 1"),
            (42, "x contains 'a'"),
            (False, "x contains true"),
            (None, "x contains null"),
            ({}, "x contains 'key'"),
        ):
            with self.subTest(field=field, predicate=predicate):
                with self.assertRaises(FilterEvaluationError) as caught:
                    evaluate(predicate, {"x": field})

                self.assertIsInstance(caught.exception, FilterError)
                self.assertTrue(caught.exception.message)
