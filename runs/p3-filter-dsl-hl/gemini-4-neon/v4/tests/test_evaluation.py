"""Tests for query filter DSL evaluation semantics and strict type rules."""

from __future__ import annotations

from collections import UserDict
from types import MappingProxyType
import unittest

from filter_dsl import FilterError, FilterEvaluationError, evaluate_filter


class TestFieldResolutionAndMissingValues(unittest.TestCase):
    """Dotted lookup across Mapping types and missing-vs-null semantics."""

    def test_nested_mapping_lookup_supports_arbitrary_mappings(self) -> None:
        record = MappingProxyType({"user": UserDict({"profile": {"age": 28}})})

        self.assertTrue(evaluate_filter("user.profile.age == 28", record))
        self.assertFalse(evaluate_filter("user.profile.missing == 28", record))

    def test_non_mapping_intermediates_resolve_as_missing(self) -> None:
        for intermediate in (None, 42, "text", [1, 2], True):
            with self.subTest(intermediate=intermediate):
                record = {"a": intermediate}
                self.assertFalse(evaluate_filter("a.b == null", record))
                self.assertTrue(evaluate_filter("a.b != null", record))

    def test_missing_field_differs_from_present_none(self) -> None:
        missing_record: dict[str, object] = {}
        present_null_record: dict[str, object] = {"x": None}

        self.assertFalse(evaluate_filter("x == null", missing_record))
        self.assertTrue(evaluate_filter("x != null", missing_record))
        self.assertFalse(evaluate_filter("x == 1", missing_record))
        self.assertTrue(evaluate_filter("x != 1", missing_record))

        self.assertTrue(evaluate_filter("x == null", present_null_record))
        self.assertFalse(evaluate_filter("x != null", present_null_record))
        self.assertFalse(evaluate_filter("x == false", present_null_record))
        self.assertTrue(evaluate_filter("x != false", present_null_record))

    def test_missing_field_returns_false_for_ordering_in_and_contains(self) -> None:
        record: dict[str, object] = {}

        for expression in (
            "x < 10",
            "x <= 10",
            "x > 10",
            "x >= 10",
            "x < null",
            "x in [null, 1]",
            "x contains 'a'",
            "x contains 1",
        ):
            with self.subTest(expression=expression):
                self.assertFalse(evaluate_filter(expression, record))


class TestStrictEquality(unittest.TestCase):
    """Strict bool vs int/float equality while preserving int == float."""

    def test_bool_never_equals_int_or_float(self) -> None:
        cases = [
            ("v == 1", {"v": True}, False),
            ("v == 0", {"v": False}, False),
            ("v == 1.0", {"v": True}, False),
            ("v == 0.0", {"v": False}, False),
            ("v == true", {"v": 1}, False),
            ("v == false", {"v": 0}, False),
            ("v == true", {"v": 1.0}, False),
            ("v == false", {"v": 0.0}, False),
            ("v != 1", {"v": True}, True),
            ("v != true", {"v": 1}, True),
            ("v == true", {"v": True}, True),
            ("v == false", {"v": False}, True),
        ]

        for expression, record, expected in cases:
            with self.subTest(expression=expression, record=record):
                self.assertEqual(evaluate_filter(expression, record), expected)

    def test_int_and_float_numeric_equality(self) -> None:
        self.assertTrue(evaluate_filter("v == 1.0", {"v": 1}))
        self.assertTrue(evaluate_filter("v == 1", {"v": 1.0}))
        self.assertTrue(evaluate_filter("v == 0.0", {"v": 0}))
        self.assertFalse(evaluate_filter("v != 1.0", {"v": 1}))


class TestOrderingComparisons(unittest.TestCase):
    """Numeric and string ordering plus type errors on invalid combinations."""

    def test_numeric_and_string_ordering(self) -> None:
        cases = [
            ("n < 10", {"n": 5}, True),
            ("n < 5", {"n": 5}, False),
            ("n <= 5.0", {"n": 5}, True),
            ("n > 2", {"n": 2.5}, True),
            ("n >= -1.5", {"n": -1.5}, True),
            ("s < 'b'", {"s": "a"}, True),
            ("s <= 'a'", {"s": "a"}, True),
            ("s > 'a'", {"s": "b"}, True),
            ("s >= 'b'", {"s": "a"}, False),
        ]

        for expression, record, expected in cases:
            with self.subTest(expression=expression, record=record):
                self.assertEqual(evaluate_filter(expression, record), expected)

    def test_invalid_ordering_types_raise_evaluation_error(self) -> None:
        cases = [
            ("v < 2", {"v": True}),
            ("v <= true", {"v": False}),
            ("v > 0", {"v": None}),
            ("v >= null", {"v": None}),
            ("v < 10", {"v": "5"}),
            ("v < '10'", {"v": 5}),
            ("v < null", {"v": 5}),
            ("v < true", {"v": 5}),
            ("v > 1", {"v": [1, 2]}),
            ("v < 'a'", {"v": {"k": "v"}}),
        ]

        for expression, record in cases:
            with self.subTest(expression=expression, record=record):
                with self.assertRaises(FilterEvaluationError) as ctx:
                    evaluate_filter(expression, record)
                self.assertIsInstance(ctx.exception, FilterError)


class TestMembershipAndContainment(unittest.TestCase):
    """Semantics for 'in' and 'contains' operators."""

    def test_in_uses_strict_equality(self) -> None:
        cases = [
            ("v in [1, 2]", {"v": True}, False),
            ("v in [true, false]", {"v": 1}, False),
            ("v in [1.0, 2.0]", {"v": 1}, True),
            ("v in [null]", {"v": None}, True),
            ("v in [null]", {}, False),
            ("v in []", {"v": 1}, False),
        ]

        for expression, record, expected in cases:
            with self.subTest(expression=expression, record=record):
                self.assertEqual(evaluate_filter(expression, record), expected)

    def test_contains_on_strings(self) -> None:
        self.assertTrue(evaluate_filter("s contains 'ell'", {"s": "hello"}))
        self.assertFalse(evaluate_filter("s contains 'xyz'", {"s": "hello"}))
        self.assertTrue(evaluate_filter("s contains ''", {"s": "hello"}))

        for bad_expr in ("s contains 1", "s contains true", "s contains null"):
            with self.subTest(expression=bad_expr):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_filter(bad_expr, {"s": "hello"})

    def test_contains_on_lists_and_tuples_uses_strict_equality(self) -> None:
        cases = [
            ("items contains 1", {"items": [1, 2, 3]}, True),
            ("items contains 1.0", {"items": (1, 2, 3)}, True),
            ("items contains true", {"items": [1, 2, 3]}, False),
            ("items contains 1", {"items": [True, False]}, False),
            ("items contains true", {"items": (True, False)}, True),
            ("items contains null", {"items": [None, "a"]}, True),
            ("items contains 'b'", {"items": []}, False),
        ]

        for expression, record, expected in cases:
            with self.subTest(expression=expression, record=record):
                self.assertEqual(evaluate_filter(expression, record), expected)

    def test_contains_on_unsupported_field_types_raises_evaluation_error(self) -> None:
        for invalid_value in (42, 3.14, True, None, {"a": 1}, {1, 2}):
            with self.subTest(invalid_value=invalid_value):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_filter("v contains 1", {"v": invalid_value})


class TestShortCircuiting(unittest.TestCase):
    """Short-circuiting AND/OR prevents right-hand evaluation errors."""

    def test_and_short_circuits_when_left_is_false(self) -> None:
        record = {"flag": False, "bad": None}
        self.assertFalse(evaluate_filter("flag == true AND bad < 10", record))

    def test_and_evaluates_right_when_left_is_true(self) -> None:
        record = {"flag": True, "bad": None}
        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("flag == true AND bad < 10", record)

    def test_or_short_circuits_when_left_is_true(self) -> None:
        record = {"flag": True, "bad": 123}
        self.assertTrue(evaluate_filter("flag == true OR bad contains 'a'", record))

    def test_or_evaluates_right_when_left_is_false(self) -> None:
        record = {"flag": False, "bad": 123}
        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("flag == true OR bad contains 'a'", record)


if __name__ == "__main__":
    unittest.main()
