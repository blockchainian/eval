"""Evaluation behavior: field lookup, comparisons, and boolean logic."""

import unittest
from types import MappingProxyType

from filter_dsl import (
    FilterError,
    FilterEvaluationError,
    FilterSyntaxError,
    evaluate_filter,
)


class EvaluationTestCase(unittest.TestCase):
    """Shared table assertions for expressions applied to a field named x."""

    def assert_field_results(self, cases: tuple[tuple[object, str, bool], ...]) -> None:
        for field_value, expression, expected_result in cases:
            with self.subTest(field_value=field_value, expression=expression):
                self.assertIs(evaluate_filter(expression, {"x": field_value}), expected_result)

    def assert_field_errors(self, cases: tuple[tuple[object, str], ...]) -> None:
        for field_value, expression in cases:
            with self.subTest(field_value=field_value, expression=expression):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_filter(expression, {"x": field_value})


class FieldResolutionTests(unittest.TestCase):
    def test_lookup_crosses_any_mapping_type(self) -> None:
        record = MappingProxyType({"user": MappingProxyType({"profile": {"age": 30}})})

        self.assertTrue(evaluate_filter("user.profile.age == 30", record))

    def test_unresolvable_path_is_missing(self) -> None:
        cases: tuple[tuple[str, dict[str, object]], ...] = (
            ("absent key", {}),
            ("absent nested key", {"a": {}}),
            ("null intermediate", {"a": None}),
            ("string intermediate", {"a": "b"}),
            ("list intermediate", {"a": [{"b": None}]}),
            ("key containing a dot", {"a.b": None}),
        )

        for description, record in cases:
            with self.subTest(description):
                self.assertFalse(evaluate_filter("a.b == null", record))
                self.assertTrue(evaluate_filter("a.b != null", record))

    def test_attributes_are_not_fields(self) -> None:
        self.assertFalse(evaluate_filter("x.real == 1", {"x": 1}))


class MissingFieldTests(unittest.TestCase):
    def test_result_for_each_operator(self) -> None:
        cases: tuple[tuple[str, bool], ...] = (
            ("x == 1", False),
            ("x == null", False),
            ("x != 1", True),
            ("x != null", True),
            ("x < 1", False),
            ("x <= 1", False),
            ("x > 1", False),
            ("x >= 1", False),
            ("x < null", False),
            ("x in [1, null]", False),
            ("x contains 'a'", False),
            ("x contains null", False),
        )

        for expression, expected_result in cases:
            with self.subTest(expression=expression):
                self.assertIs(evaluate_filter(expression, {}), expected_result)


class EqualityTests(EvaluationTestCase):
    def test_present_null(self) -> None:
        self.assert_field_results(
            (
                (None, "x == null", True),
                (None, "x != null", False),
                (None, "x == false", False),
                (None, "x == 0", False),
                (0, "x == null", False),
            )
        )

    def test_booleans_never_equal_numbers(self) -> None:
        self.assert_field_results(
            (
                (True, "x == 1", False),
                (True, "x != 1", True),
                (True, "x == 1.0", False),
                (False, "x == 0", False),
                (False, "x != 0", True),
                (1, "x == true", False),
                (0.0, "x == false", False),
                (True, "x == true", True),
                (False, "x == true", False),
            )
        )

    def test_int_and_float_compare_by_value(self) -> None:
        self.assert_field_results(
            (
                (1, "x == 1.0", True),
                (1.0, "x == 1", True),
                (1, "x != 1.0", False),
                (1, "x == 1.5", False),
            )
        )

    def test_unrelated_types_are_unequal(self) -> None:
        self.assert_field_results(
            (
                ("1", "x == 1", False),
                ("1", "x != 1", True),
                ("a", "x == 'A'", False),
                ([1], "x == 1", False),
                ({"y": 1}, "x != 1", True),
            )
        )


class OrderingTests(EvaluationTestCase):
    def test_numbers(self) -> None:
        self.assert_field_results(
            (
                (1, "x < 2", True),
                (2, "x < 2", False),
                (2, "x <= 2", True),
                (3, "x <= 2", False),
                (3, "x > 2.5", True),
                (2, "x > 2", False),
                (2.0, "x >= 2", True),
                (-3, "x >= -2", False),
            )
        )

    def test_strings(self) -> None:
        self.assert_field_results(
            (
                ("apple", "x < 'banana'", True),
                ("Zebra", "x < 'apple'", True),
                ("10", "x < '9'", True),
                ("a", "x <= 'a'", True),
                ("b", "x > 'a'", True),
                ("a", "x >= 'b'", False),
            )
        )

    def test_invalid_operand_types_raise(self) -> None:
        self.assert_field_errors(
            (
                (None, "x < 1"),
                (None, "x >= null"),
                (True, "x <= 1"),
                (True, "x > false"),
                (1, "x < true"),
                (1, "x > null"),
                (1, "x < '2'"),
                ("1", "x >= 2"),
                ([1], "x < 2"),
                ({"y": 1}, "x > 0"),
            )
        )


class MembershipTests(EvaluationTestCase):
    def test_uses_strict_equality(self) -> None:
        self.assert_field_results(
            (
                (2, "x in [1, 2, 3]", True),
                (4, "x in [1, 2, 3]", False),
                (1.0, "x in [1]", True),
                (True, "x in [1, 1.0]", False),
                (0, "x in [false]", False),
                (True, "x in [1, true]", True),
                (None, "x in [null]", True),
                (None, "x in [0, false, '']", False),
                ("a", "x in ['abc']", False),
                ([1], "x in [1]", False),
            )
        )


class ContainmentTests(EvaluationTestCase):
    def test_string_field_matches_substrings(self) -> None:
        self.assert_field_results(
            (
                ("hello world", "x contains 'lo wo'", True),
                ("hello", "x contains ''", True),
                ("hello", "x contains 'HELLO'", False),
            )
        )

    def test_sequence_field_uses_strict_equality(self) -> None:
        self.assert_field_results(
            (
                (["a", "b"], "x contains 'b'", True),
                (("a", "b"), "x contains 'b'", True),
                (["abc"], "x contains 'b'", False),
                ([1], "x contains 1.0", True),
                ([1, 0], "x contains true", False),
                ((True,), "x contains 1", False),
                ([None], "x contains null", True),
                ([], "x contains null", False),
            )
        )

    def test_string_field_rejects_other_literals(self) -> None:
        self.assert_field_errors(
            (
                ("a1", "x contains 1"),
                ("a", "x contains 1.5"),
                ("true", "x contains true"),
                ("null", "x contains null"),
            )
        )

    def test_unsupported_field_types_raise(self) -> None:
        self.assert_field_errors(
            (
                (1, "x contains 1"),
                (1.5, "x contains 1"),
                (True, "x contains true"),
                (None, "x contains null"),
                ({"a": 1}, "x contains 'a'"),
                ({"a"}, "x contains 'a'"),
            )
        )


class ShortCircuitTests(unittest.TestCase):
    # "bad < 1" raises whenever it is evaluated.
    RECORD: dict[str, object] = {"n": 1, "bad": None}

    def test_decided_left_side_skips_right_side(self) -> None:
        cases: tuple[tuple[str, bool], ...] = (
            ("n == 2 AND bad < 1", False),
            ("n == 1 OR bad < 1", True),
            ("n == 2 AND bad < 1 AND bad < 1", False),
            ("n == 1 OR bad < 1 OR bad < 1", True),
            ("n == 2 AND (n == 1 OR bad < 1)", False),
            ("n == 1 OR bad < 1 AND bad < 1", True),
            ("NOT (n == 2 AND bad < 1)", True),
            ("n == 2 AND bad < 1 OR n == 1", True),
            ("(n == 1 OR bad < 1) AND n == 2", False),
        )

        for expression, expected_result in cases:
            with self.subTest(expression=expression):
                self.assertIs(evaluate_filter(expression, self.RECORD), expected_result)

    def test_undecided_left_side_evaluates_right_side(self) -> None:
        expressions = (
            "n == 1 AND bad < 1",
            "n == 2 OR bad < 1",
            "n == 2 AND bad < 1 OR bad < 1",
        )

        for expression in expressions:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_filter(expression, self.RECORD)

    def test_left_side_is_evaluated_first(self) -> None:
        for expression in ("bad < 1 AND n == 2", "bad < 1 OR n == 1"):
            with self.subTest(expression=expression):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_filter(expression, self.RECORD)


class EvaluationErrorStructureTests(unittest.TestCase):
    def test_error_is_a_filter_error_with_a_message(self) -> None:
        with self.assertRaises(FilterEvaluationError) as caught:
            evaluate_filter("x < 1", {"x": None})

        error = caught.exception
        self.assertIsInstance(error, FilterError)
        self.assertNotIsInstance(error, FilterSyntaxError)
        self.assertIsInstance(error.message, str)
        self.assertNotEqual(error.message, "")


if __name__ == "__main__":
    unittest.main()
