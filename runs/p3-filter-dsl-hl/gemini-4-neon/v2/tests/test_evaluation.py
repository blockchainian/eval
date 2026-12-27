from __future__ import annotations

from dataclasses import FrozenInstanceError
from types import MappingProxyType
import unittest

from filter_dsl import (
    FilterError,
    FilterEvaluationError,
    compile_filter,
    evaluate_filter,
)


class TestFieldResolution(unittest.TestCase):
    def test_nested_mapping_lookup_supports_custom_mappings(self) -> None:
        record = MappingProxyType({"user": MappingProxyType({"profile": {"age": 30}})})
        self.assertTrue(evaluate_filter("user.profile.age == 30", record))

    def test_non_mapping_intermediate_treated_as_missing(self) -> None:
        self.assertFalse(evaluate_filter("user.profile.age == 30", {"user": "not_a_dict"}))
        self.assertFalse(evaluate_filter("user.profile.age == null", {"user": None}))
        self.assertTrue(evaluate_filter("user.profile.age != null", {"user": [1, 2]}))


class TestStrictEquality(unittest.TestCase):
    def test_bool_never_equals_int_or_float(self) -> None:
        cases = [
            ("flag == 1", {"flag": True}, False),
            ("flag == 0", {"flag": False}, False),
            ("flag == 1.0", {"flag": True}, False),
            ("count == true", {"count": 1}, False),
            ("count == false", {"count": 0}, False),
            ("flag != 1", {"flag": True}, True),
            ("flag != 0", {"flag": False}, True),
        ]
        for expression, record, expected in cases:
            with self.subTest(expression=expression, record=record):
                self.assertEqual(evaluate_filter(expression, record), expected)

    def test_int_and_float_numeric_equality(self) -> None:
        self.assertTrue(evaluate_filter("score == 1.0", {"score": 1}))
        self.assertTrue(evaluate_filter("score == 1", {"score": 1.0}))
        self.assertFalse(evaluate_filter("score != 1.0", {"score": 1}))

    def test_missing_field_vs_present_none(self) -> None:
        self.assertFalse(evaluate_filter("x == null", {}))
        self.assertTrue(evaluate_filter("x != null", {}))
        self.assertFalse(evaluate_filter("x == 1", {}))
        self.assertTrue(evaluate_filter("x != 1", {}))

        self.assertTrue(evaluate_filter("x == null", {"x": None}))
        self.assertFalse(evaluate_filter("x != null", {"x": None}))


class TestOrderingComparisons(unittest.TestCase):
    def test_numeric_and_string_ordering(self) -> None:
        self.assertTrue(evaluate_filter("n < 5 AND n <= 4.0 AND n > 3.5 AND n >= 4", {"n": 4}))
        self.assertTrue(evaluate_filter("s < 'b' AND s <= 'a' AND s > '' AND s >= 'a'", {"s": "a"}))

    def test_missing_field_ordering_returns_false(self) -> None:
        for operator in ("<", "<=", ">", ">="):
            with self.subTest(operator=operator):
                self.assertFalse(evaluate_filter(f"missing {operator} 10", {}))

    def test_invalid_ordering_types_raise_evaluation_error(self) -> None:
        cases = [
            ("x < 1", {"x": True}),
            ("x < true", {"x": 1}),
            ("x < 1", {"x": None}),
            ("x < null", {"x": 1}),
            ("x < 1", {"x": "1"}),
            ("x < '1'", {"x": 1}),
            ("x < 1", {"x": [1]}),
            ("x < 1", {"x": {"a": 1}}),
        ]
        for expression, record in cases:
            with self.subTest(expression=expression, record=record):
                with self.assertRaises(FilterEvaluationError) as ctx:
                    evaluate_filter(expression, record)
                self.assertIsInstance(ctx.exception, FilterError)
                self.assertTrue(ctx.exception.message)


class TestMembershipIn(unittest.TestCase):
    def test_missing_field_and_empty_list_return_false(self) -> None:
        self.assertFalse(evaluate_filter("x in [1, 2, null]", {}))
        self.assertFalse(evaluate_filter("x in []", {"x": 1}))

    def test_in_uses_strict_equality(self) -> None:
        self.assertFalse(evaluate_filter("x in [1, 0]", {"x": True}))
        self.assertFalse(evaluate_filter("x in [true, false]", {"x": 1}))
        self.assertTrue(evaluate_filter("x in [1.0, 2.0]", {"x": 1}))
        self.assertTrue(evaluate_filter("x in [null, 'a']", {"x": None}))


class TestContainmentContains(unittest.TestCase):
    def test_missing_field_returns_false(self) -> None:
        self.assertFalse(evaluate_filter("tags contains 'py'", {}))

    def test_string_contains_substring_and_rejects_non_string_rhs(self) -> None:
        self.assertTrue(evaluate_filter("title contains 'dsl'", {"title": "filter dsl"}))
        self.assertFalse(evaluate_filter("title contains 'sql'", {"title": "filter dsl"}))

        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("title contains 1", {"title": "123"})

    def test_list_and_tuple_contains_with_strict_equality(self) -> None:
        self.assertTrue(evaluate_filter("items contains 1", {"items": [1.0, "a"]}))
        self.assertFalse(evaluate_filter("items contains true", {"items": [1, 0]}))
        self.assertTrue(evaluate_filter("items contains null", {"items": (1, None)}))
        self.assertFalse(evaluate_filter("items contains 1", {"items": (True, False)}))

    def test_unsupported_field_types_raise_evaluation_error(self) -> None:
        for bad_value in (42, True, None, {"a": 1}):
            with self.subTest(bad_value=bad_value):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_filter("x contains 'a'", {"x": bad_value})


class TestBooleanLogicAndShortCircuit(unittest.TestCase):
    def test_and_short_circuits_right_evaluation_error(self) -> None:
        self.assertFalse(
            evaluate_filter("ok == true AND bad < 1", {"ok": False, "bad": "oops"})
        )
        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("ok == true AND bad < 1", {"ok": True, "bad": "oops"})

    def test_or_short_circuits_right_evaluation_error(self) -> None:
        self.assertTrue(
            evaluate_filter("ok == true OR bad < 1", {"ok": True, "bad": "oops"})
        )
        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("ok == true OR bad < 1", {"ok": False, "bad": "oops"})


class TestCompiledFilter(unittest.TestCase):
    def test_compiled_filter_matches_and_filters_iterables(self) -> None:
        compiled = compile_filter("age >= 18 AND active == true")
        records = [
            {"id": 1, "age": 20, "active": True},
            {"id": 2, "age": 17, "active": True},
            {"id": 3, "age": 25, "active": False},
            {"id": 4, "age": 18, "active": True},
        ]

        self.assertTrue(compiled.matches(records[0]))
        self.assertFalse(compiled.matches(records[1]))

        filtered = compiled.filter_records(record for record in records)
        self.assertEqual(filtered, [records[0], records[3]])

    def test_compiled_filter_is_immutable(self) -> None:
        compiled = compile_filter("x == 1")
        with self.assertRaises(FrozenInstanceError):
            compiled.expression = "x == 2"  # type: ignore[misc]

    def test_non_mapping_record_raises_evaluation_error(self) -> None:
        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("x == 1", ["not", "a", "mapping"])  # type: ignore[arg-type]


if __name__ == "__main__":
    unittest.main()
