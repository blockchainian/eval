import unittest
from collections import UserDict, defaultdict
from types import MappingProxyType

from filter_dsl import (
    CompiledFilter,
    FilterError,
    FilterEvaluationError,
    compile_filter,
    evaluate,
)


class ComparisonTests(unittest.TestCase):
    def test_nested_mappings_distinguish_missing_and_null(self) -> None:
        path = "user.profile.name"
        present = MappingProxyType({"user": UserDict({"profile": {"name": None}})})
        defaulting_profile = defaultdict(lambda: None)
        missing_records = (
            {},
            {"user": {}},
            {"user": {"profile": {}}},
            {"user": None},
            {"user": {"profile": ["name"]}},
            {"user": {"profile": defaulting_profile}},
        )
        comparisons = (
            ("== null", True, False),
            ("!= null", False, True),
            ("== 'name'", False, False),
            ("!= 'name'", True, True),
            ("in [null]", True, False),
        )
        for comparison, expected_present, expected_missing in comparisons:
            expression = f"{path} {comparison}"
            with self.subTest(expression=expression, record=present):
                self.assertIs(evaluate(expression, present), expected_present)
            for record in missing_records:
                with self.subTest(expression=expression, record=record):
                    self.assertIs(evaluate(expression, record), expected_missing)

        for comparison in ("< true", "<= null", "> 'z'", ">= 0", "contains 1"):
            for record in missing_records:
                with self.subTest(comparison=comparison, record=record):
                    self.assertFalse(evaluate(f"{path} {comparison}", record))
        self.assertEqual(defaulting_profile, {})

    def test_strict_equality_and_inequality(self) -> None:
        cases = (
            (True, "1", False),
            (True, "1.0", False),
            (False, "0", False),
            (False, "0.0", False),
            (1, "true", False),
            (0.0, "false", False),
            (1, "1.0", True),
            (1.0, "1", True),
            (True, "true", True),
            (False, "true", False),
            ("1", "1", False),
            ("1", "'1'", True),
            ([], "null", False),
            ({}, "false", False),
        )
        for value, literal, expected in cases:
            with self.subTest(value=value, literal=literal):
                self.assertIs(evaluate(f"x == {literal}", {"x": value}), expected)
                self.assertIs(evaluate(f"x != {literal}", {"x": value}), not expected)

    def test_order_numbers_and_strings_with_each_operator(self) -> None:
        operators = ("<", "<=", ">", ">=")
        cases = (
            (-2, "-1.5", (True, True, False, False)),
            (1.0, "1", (False, True, False, True)),
            (3, "2.5", (False, False, True, True)),
            ("alpha", "'beta'", (True, True, False, False)),
            ("same", "'same'", (False, True, False, True)),
            ("z", "'a'", (False, False, True, True)),
        )
        for value, literal, results in cases:
            for operator, expected in zip(operators, results, strict=True):
                with self.subTest(value=value, operator=operator, literal=literal):
                    self.assertIs(evaluate(f"x {operator} {literal}", {"x": value}), expected)

    def test_reject_invalid_ordering_types(self) -> None:
        cases = (
            (True, "1"),
            (1, "true"),
            (False, "false"),
            (None, "0"),
            (None, "null"),
            ("a", "null"),
            ("a", "1"),
            (1, "'a'"),
            ([], "1"),
            ({}, "'a'"),
        )
        for value, literal in cases:
            for operator in ("<", "<=", ">", ">="):
                with self.subTest(value=value, operator=operator, literal=literal):
                    with self.assertRaises(FilterEvaluationError) as caught:
                        evaluate(f"x {operator} {literal}", {"x": value})
                    self.assertIsInstance(caught.exception, FilterError)
                    self.assertTrue(caught.exception.message)

    def test_membership_uses_strict_equality(self) -> None:
        cases = (
            (True, "[1, 1.0]", False),
            (False, "[0, 0.0]", False),
            (1, "[true, 1.0]", True),
            (0, "[false]", False),
            (True, "[true, 1]", True),
            (None, "['null', null]", True),
            ("null", "[null]", False),
            (None, "[]", False),
        )
        for value, literals, expected in cases:
            with self.subTest(value=value, literals=literals):
                self.assertIs(evaluate(f"x in {literals}", {"x": value}), expected)

    def test_contains_matches_substrings_or_strict_sequence_elements(self) -> None:
        cases = (
            ("catapult", "'tap'", True),
            ("catapult", "'Tap'", False),
            ("catapult", "''", True),
            (["catapult"], "'tap'", False),
            ([True, 4], "1", False),
            ([False], "0.0", False),
            ([1], "true", False),
            ([1], "1.0", True),
            ((True,), "1.0", False),
            ((0.0, None), "false", False),
            ((0.0, None), "null", True),
            (["a"], "'a'", True),
            ([], "null", False),
        )
        for value, literal, expected in cases:
            with self.subTest(value=value, literal=literal):
                self.assertIs(evaluate(f"x contains {literal}", {"x": value}), expected)

    def test_reject_invalid_containment_types(self) -> None:
        cases = (
            ("catapult", "1"),
            ("catapult", "1.0"),
            ("catapult", "true"),
            ("catapult", "null"),
            (1, "1"),
            (True, "true"),
            (None, "null"),
            ({"a": 1}, "'a'"),
            ({"a"}, "'a'"),
        )
        for value, literal in cases:
            with self.subTest(value=value, literal=literal):
                with self.assertRaises(FilterEvaluationError):
                    evaluate(f"x contains {literal}", {"x": value})


class BooleanEvaluationTests(unittest.TestCase):
    def test_boolean_chains_short_circuit_from_left_to_right(self) -> None:
        record = {"flag": True, "invalid": None}
        cases = (
            ("flag == false AND invalid < 1", False),
            ("flag == true OR invalid < 1", True),
            ("flag == true AND flag == false AND invalid < 1", False),
            ("flag == false OR flag == true OR invalid < 1", True),
            ("flag == true OR (invalid < 1 AND flag == false)", True),
            ("NOT (flag == false AND invalid < 1)", True),
        )
        for expression, expected in cases:
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, record), expected)

        for expression in (
            "flag == true AND invalid < 1",
            "flag == false OR invalid < 1",
            "flag == true AND invalid < 1 AND flag == false",
            "flag == false OR invalid < 1 OR flag == true",
        ):
            with self.subTest(expression=expression):
                with self.assertRaises(FilterEvaluationError):
                    evaluate(expression, record)


class CompiledFilterTests(unittest.TestCase):
    def test_reuse_an_immutable_filter_across_single_records_and_iterables(self) -> None:
        compiled = compile_filter("active == true AND profile.age >= 18")
        adult = {"active": True, "profile": {"age": 18}}
        younger = {"active": True, "profile": {"age": 17}}
        inactive = {"active": False, "profile": {"age": None}}
        record_without_profile = {"active": True}
        older = {"active": True, "profile": {"age": 35}}

        self.assertIsInstance(compiled, CompiledFilter)
        self.assertTrue(compiled.matches(adult))
        self.assertFalse(compiled.matches(younger))
        self.assertEqual(compiled.filter(()), [])
        records = (record for record in (adult, younger, inactive, record_without_profile, older, adult))
        result = compiled.filter(records)
        self.assertIsInstance(result, list)
        self.assertEqual(result, [adult, older, adult])
        self.assertIs(result[0], adult)
        self.assertIs(result[1], older)
        self.assertTrue(compiled.matches(older))
        with self.assertRaises((AttributeError, TypeError)):
            setattr(compiled, "matches", lambda record: False)

    def test_compiled_filter_can_be_reused_after_evaluation_error(self) -> None:
        compiled = compile_filter("x > 1")
        with self.assertRaises(FilterEvaluationError):
            compiled.filter(iter(({"x": 2}, {"x": None})))
        self.assertTrue(compiled.matches({"x": 2}))
