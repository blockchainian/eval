from __future__ import annotations

from types import MappingProxyType
import unittest

from filter_dsl import FilterEvaluationError, evaluate_filter


class FieldResolutionTests(unittest.TestCase):
    """Tests for dotted path resolution across mappings and non-mapping intermediates."""

    def test_nested_mapping_including_custom_mapping(self) -> None:
        record = MappingProxyType({"user": MappingProxyType({"profile": {"age": 28}})})
        self.assertTrue(evaluate_filter("user.profile.age == 28", record))

    def test_non_mapping_intermediates_are_treated_as_missing(self) -> None:
        intermediates: list[object] = [42, [1, 2], None, "text"]
        for intermediate in intermediates:
            with self.subTest(intermediate=intermediate):
                record: dict[str, object] = {"user": intermediate}
                self.assertFalse(evaluate_filter("user.age == null", record))
                self.assertTrue(evaluate_filter("user.age != null", record))


class MissingVsNullTests(unittest.TestCase):
    """Tests distinguishing missing fields from present None values."""

    def test_missing_field_semantics(self) -> None:
        record: dict[str, object] = {}
        self.assertFalse(evaluate_filter("x == null", record))
        self.assertFalse(evaluate_filter("x == 1", record))
        self.assertTrue(evaluate_filter("x != null", record))
        self.assertTrue(evaluate_filter("x != 1", record))
        self.assertFalse(evaluate_filter("x < 1", record))
        self.assertFalse(evaluate_filter("x in [null, 1]", record))
        self.assertFalse(evaluate_filter("x contains 'a'", record))

    def test_present_none_semantics(self) -> None:
        record: dict[str, object] = {"x": None}
        self.assertTrue(evaluate_filter("x == null", record))
        self.assertFalse(evaluate_filter("x != null", record))
        self.assertTrue(evaluate_filter("x in [null, 1]", record))
        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("x < 1", record)
        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("x contains 'a'", record)


class StrictEqualityTests(unittest.TestCase):
    """Tests for strict bool vs numeric equality and int/float equality."""

    def test_booleans_never_equal_numbers(self) -> None:
        cases: list[tuple[str, dict[str, object], bool]] = [
            ("x == 1", {"x": True}, False),
            ("x == 0", {"x": False}, False),
            ("x == 1.0", {"x": True}, False),
            ("x == 0.0", {"x": False}, False),
            ("x == true", {"x": 1}, False),
            ("x == false", {"x": 0}, False),
            ("x != 1", {"x": True}, True),
            ("x == true", {"x": True}, True),
            ("x == false", {"x": False}, True),
        ]

        for expression, record, expected in cases:
            with self.subTest(expression=expression, record=record):
                self.assertEqual(evaluate_filter(expression, record), expected)

    def test_numeric_int_and_float_equality_preserved(self) -> None:
        self.assertTrue(evaluate_filter("x == 1.0", {"x": 1}))
        self.assertTrue(evaluate_filter("x == 1", {"x": 1.0}))
        self.assertTrue(evaluate_filter("x == 0.0", {"x": -0}))
        self.assertFalse(evaluate_filter("x != 1.0", {"x": 1}))


class OrderingComparisonTests(unittest.TestCase):
    """Tests for numeric and string ordering comparisons and type errors."""

    def test_numeric_and_string_ordering(self) -> None:
        cases: list[tuple[str, dict[str, object], bool]] = [
            ("n < 5", {"n": 4.5}, True),
            ("n <= 5.0", {"n": 5}, True),
            ("n > -2", {"n": -1.5}, True),
            ("n >= 3", {"n": 2.9}, False),
            ("s < 'b'", {"s": "a"}, True),
            ("s <= 'a'", {"s": "a"}, True),
            ("s > 'a'", {"s": "b"}, True),
            ("s >= 'z'", {"s": "a"}, False),
        ]

        for expression, record, expected in cases:
            with self.subTest(expression=expression, record=record):
                self.assertEqual(evaluate_filter(expression, record), expected)

    def test_invalid_ordering_types_raise_evaluation_error(self) -> None:
        cases: list[tuple[str, dict[str, object]]] = [
            ("x < 1", {"x": None}),
            ("x <= true", {"x": True}),
            ("x < 2", {"x": True}),
            ("x > 0", {"x": False}),
            ("x < 10", {"x": "5"}),
            ("x > 'a'", {"x": 1}),
            ("x < 1", {"x": [1]}),
            ("x >= 1", {"x": {"a": 1}}),
        ]

        for expression, record in cases:
            with self.subTest(expression=expression, record=record):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_filter(expression, record)


class MembershipTests(unittest.TestCase):
    """Tests for `in` membership comparisons under strict equality."""

    def test_membership_uses_strict_equality(self) -> None:
        cases: list[tuple[str, dict[str, object], bool]] = [
            ("x in [1]", {"x": True}, False),
            ("x in [true]", {"x": 1}, False),
            ("x in [1.0]", {"x": 1}, True),
            ("x in [null]", {"x": None}, True),
            ("x in []", {"x": 1}, False),
            ("missing in [1, null]", {}, False),
        ]

        for expression, record, expected in cases:
            with self.subTest(expression=expression, record=record):
                self.assertEqual(evaluate_filter(expression, record), expected)


class ContainmentTests(unittest.TestCase):
    """Tests for `contains` on strings, lists, tuples, and invalid types."""

    def test_contains_on_string_list_and_tuple(self) -> None:
        cases: list[tuple[str, dict[str, object], bool]] = [
            ("s contains 'bar'", {"s": "foobar"}, True),
            ("s contains 'baz'", {"s": "foobar"}, False),
            ("items contains 1", {"items": [1.0, 2]}, True),
            ("items contains true", {"items": [1, 2]}, False),
            ("items contains null", {"items": (None, "a")}, True),
            ("items contains false", {"items": (0, 1)}, False),
            ("missing contains 'a'", {}, False),
        ]

        for expression, record, expected in cases:
            with self.subTest(expression=expression, record=record):
                self.assertEqual(evaluate_filter(expression, record), expected)

    def test_contains_raises_evaluation_error_for_invalid_types(self) -> None:
        cases: list[tuple[str, dict[str, object]]] = [
            ("s contains 1", {"s": "123"}),
            ("s contains null", {"s": "null"}),
            ("x contains 1", {"x": 123}),
            ("x contains true", {"x": True}),
            ("x contains 'a'", {"x": None}),
            ("x contains 'a'", {"x": {"a": 1}}),
            ("x contains 1", {"x": {1, 2}}),
        ]

        for expression, record in cases:
            with self.subTest(expression=expression, record=record):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_filter(expression, record)


class BooleanLogicAndShortCircuitTests(unittest.TestCase):
    """Tests for NOT, AND, OR, and short-circuiting over evaluation errors."""

    def test_not_negates_operand(self) -> None:
        self.assertTrue(evaluate_filter("NOT x == 1", {"x": 2}))
        self.assertFalse(evaluate_filter("NOT x == 1", {"x": 1}))

    def test_and_short_circuits_right_evaluation_error(self) -> None:
        record: dict[str, object] = {"active": False, "count": "not-a-number"}
        self.assertFalse(evaluate_filter("active == true AND count > 5", record))

        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("active == false AND count > 5", record)

    def test_or_short_circuits_right_evaluation_error(self) -> None:
        record: dict[str, object] = {"active": True, "count": "not-a-number"}
        self.assertTrue(evaluate_filter("active == true OR count > 5", record))

        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("active == false OR count > 5", record)


if __name__ == "__main__":
    unittest.main()
