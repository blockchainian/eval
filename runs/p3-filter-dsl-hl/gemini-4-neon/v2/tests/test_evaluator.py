"""Unit tests for query filter DSL evaluation semantics and compiled filters."""

from __future__ import annotations

from dataclasses import FrozenInstanceError
from types import MappingProxyType
import unittest

from filter_dsl import (
    CompiledFilter,
    FilterError,
    FilterEvaluationError,
    compile_filter,
    evaluate_filter,
)


class TestFieldResolution(unittest.TestCase):
    """Tests for nested mapping lookup and missing vs present None semantics."""

    def test_resolve_nested_mappings_including_mapping_proxy(self) -> None:
        record = MappingProxyType(
            {"user": MappingProxyType({"profile": {"age": 30}})}
        )

        self.assertTrue(evaluate_filter("user.profile.age == 30", record))
        self.assertFalse(evaluate_filter("user.profile.missing == null", record))

    def test_treat_non_mapping_intermediates_as_missing(self) -> None:
        for intermediate in [None, 42, "text", [1, 2], True]:
            with self.subTest(intermediate=intermediate):
                record = {"user": intermediate}
                self.assertFalse(evaluate_filter("user.name == null", record))
                self.assertTrue(evaluate_filter("user.name != null", record))
                self.assertFalse(evaluate_filter("user.name < 10", record))
                self.assertFalse(evaluate_filter("user.name in [null]", record))
                self.assertFalse(evaluate_filter("user.name contains 'a'", record))

    def test_distinguish_missing_from_present_none(self) -> None:
        present_none = {"x": None}
        missing: dict[str, object] = {}

        self.assertTrue(evaluate_filter("x == null", present_none))
        self.assertFalse(evaluate_filter("x != null", present_none))

        self.assertFalse(evaluate_filter("x == null", missing))
        self.assertTrue(evaluate_filter("x != null", missing))
        self.assertFalse(evaluate_filter("x == 1", missing))
        self.assertTrue(evaluate_filter("x != 1", missing))


class TestStrictEquality(unittest.TestCase):
    """Tests for strict bool vs numeric equality and int/float equality."""

    def test_separate_bool_from_int_and_float(self) -> None:
        self.assertFalse(evaluate_filter("flag == 1", {"flag": True}))
        self.assertFalse(evaluate_filter("flag == 1.0", {"flag": True}))
        self.assertFalse(evaluate_filter("flag == 0", {"flag": False}))
        self.assertFalse(evaluate_filter("flag == 0.0", {"flag": False}))

        self.assertFalse(evaluate_filter("n == true", {"n": 1}))
        self.assertFalse(evaluate_filter("n == true", {"n": 1.0}))
        self.assertFalse(evaluate_filter("n == false", {"n": 0}))
        self.assertFalse(evaluate_filter("n == false", {"n": 0.0}))

        self.assertTrue(evaluate_filter("flag != 1", {"flag": True}))
        self.assertTrue(evaluate_filter("n != true", {"n": 1}))

    def test_preserve_int_and_float_numeric_equality(self) -> None:
        self.assertTrue(evaluate_filter("n == 1.0", {"n": 1}))
        self.assertTrue(evaluate_filter("n == 1", {"n": 1.0}))
        self.assertTrue(evaluate_filter("n == -0.0", {"n": 0}))
        self.assertFalse(evaluate_filter("n != 1.0", {"n": 1}))

    def test_match_booleans_and_strings_strictly(self) -> None:
        self.assertTrue(evaluate_filter("flag == true", {"flag": True}))
        self.assertTrue(evaluate_filter("flag == false", {"flag": False}))
        self.assertFalse(evaluate_filter("flag == false", {"flag": True}))
        self.assertTrue(evaluate_filter("name == 'alice'", {"name": "alice"}))


class TestOrderingComparisons(unittest.TestCase):
    """Tests for <, <=, >, >= on numbers, strings, missing fields, and invalid types."""

    def test_compare_numbers_including_int_and_float_mix(self) -> None:
        self.assertTrue(evaluate_filter("n < 10.5", {"n": 10}))
        self.assertTrue(evaluate_filter("n <= 10.0", {"n": 10}))
        self.assertTrue(evaluate_filter("n > -5", {"n": -4.5}))
        self.assertTrue(evaluate_filter("n >= 3.14", {"n": 3.14}))
        self.assertFalse(evaluate_filter("n > 10", {"n": 10}))

    def test_compare_strings_lexicographically(self) -> None:
        self.assertTrue(evaluate_filter("s < 'b'", {"s": "a"}))
        self.assertTrue(evaluate_filter("s <= 'a'", {"s": "a"}))
        self.assertTrue(evaluate_filter("s > 'a'", {"s": "b"}))
        self.assertTrue(evaluate_filter("s >= 'b'", {"s": "b"}))

    def test_return_false_for_missing_field_in_ordering(self) -> None:
        for op in ("<", "<=", ">", ">="):
            with self.subTest(op=op):
                self.assertFalse(evaluate_filter(f"x {op} 5", {}))
                self.assertFalse(evaluate_filter(f"x {op} null", {}))

    def test_raise_evaluation_error_for_invalid_ordering_types(self) -> None:
        invalid_cases = [
            ("x < 5", {"x": True}),
            ("x <= 5", {"x": False}),
            ("x > true", {"x": True}),
            ("x < 5", {"x": None}),
            ("x < null", {"x": 5}),
            ("x < '5'", {"x": 5}),
            ("x < 5", {"x": "5"}),
            ("x >= 1", {"x": [1, 2]}),
            ("x <= 1", {"x": {"a": 1}}),
        ]
        for expr, record in invalid_cases:
            with self.subTest(expr=expr, record=record):
                with self.assertRaises(FilterEvaluationError) as ctx:
                    evaluate_filter(expr, record)

                self.assertIsInstance(ctx.exception, FilterError)


class TestMembership(unittest.TestCase):
    """Tests for IN operator with strict equality and missing fields."""

    def test_evaluate_in_with_strict_equality(self) -> None:
        self.assertTrue(evaluate_filter("x in [1, 2, 3]", {"x": 2.0}))
        self.assertFalse(evaluate_filter("x in [1, 2, 3]", {"x": True}))
        self.assertFalse(evaluate_filter("x in [true, false]", {"x": 1}))
        self.assertTrue(evaluate_filter("x in [true, false]", {"x": True}))
        self.assertTrue(evaluate_filter("x in [null, 'a']", {"x": None}))

    def test_evaluate_in_with_empty_list_and_missing_field(self) -> None:
        self.assertFalse(evaluate_filter("x in []", {"x": 1}))
        self.assertFalse(evaluate_filter("x in [null, 1]", {}))


class TestContainment(unittest.TestCase):
    """Tests for CONTAINS on strings, lists, tuples, missing fields, and invalid types."""

    def test_match_substring_on_str_field(self) -> None:
        self.assertTrue(evaluate_filter("msg contains 'world'", {"msg": "hello world"}))
        self.assertFalse(evaluate_filter("msg contains 'mars'", {"msg": "hello world"}))
        self.assertTrue(evaluate_filter("msg contains ''", {"msg": "hello"}))

    def test_raise_evaluation_error_when_str_contains_non_str(self) -> None:
        for literal in ("1", "true", "null", "1.5"):
            with self.subTest(literal=literal):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_filter(f"msg contains {literal}", {"msg": "1 true null"})

    def test_match_elements_on_list_and_tuple_with_strict_equality(self) -> None:
        self.assertTrue(evaluate_filter("tags contains 'py'", {"tags": ["py", "go"]}))
        self.assertTrue(evaluate_filter("nums contains 1.0", {"nums": (1, 2, 3)}))
        self.assertFalse(evaluate_filter("nums contains true", {"nums": [1, 2, 3]}))
        self.assertFalse(evaluate_filter("flags contains 1", {"flags": (True, False)}))
        self.assertTrue(evaluate_filter("vals contains null", {"vals": [1, None]}))

    def test_return_false_for_missing_field_in_contains(self) -> None:
        self.assertFalse(evaluate_filter("tags contains 'a'", {}))
        self.assertFalse(evaluate_filter("tags contains 1", {}))

    def test_raise_evaluation_error_for_invalid_contains_field_types(self) -> None:
        for value in (42, 3.14, True, None, {"a": 1}, {"a", "b"}):
            with self.subTest(value=value):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_filter("x contains 'a'", {"x": value})


class TestBooleanLogicAndShortCircuit(unittest.TestCase):
    """Tests for NOT, AND, OR and short-circuiting over runtime errors."""

    def test_evaluate_not_and_or(self) -> None:
        record = {"a": 1, "b": 2, "c": 3}

        self.assertFalse(evaluate_filter("NOT a == 1", record))
        self.assertTrue(evaluate_filter("NOT NOT a == 1", record))
        self.assertTrue(evaluate_filter("a == 1 AND b == 2", record))
        self.assertFalse(evaluate_filter("a == 1 AND b == 9", record))
        self.assertTrue(evaluate_filter("a == 9 OR b == 2", record))
        self.assertFalse(evaluate_filter("a == 9 OR b == 9", record))

    def test_short_circuit_and_skips_right_evaluation_error(self) -> None:
        record = {"a": 1, "bad": None}

        self.assertFalse(evaluate_filter("a == 2 AND bad < 5", record))
        self.assertFalse(evaluate_filter("a == 2 AND bad contains 'x'", record))

        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("a == 1 AND bad < 5", record)

    def test_short_circuit_or_skips_right_evaluation_error(self) -> None:
        record = {"a": 1, "bad": True}

        self.assertTrue(evaluate_filter("a == 1 OR bad < 5", record))
        self.assertTrue(evaluate_filter("a == 1 OR bad contains 'x'", record))

        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("a == 2 OR bad < 5", record)


class TestCompiledFilterAndAPI(unittest.TestCase):
    """Tests for compile_filter, immutability, match(), filter(), and record validation."""

    def test_compile_once_and_reuse_across_records(self) -> None:
        compiled = compile_filter("role == 'admin' AND score >= 80")

        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.expression, "role == 'admin' AND score >= 80")

        records = [
            {"id": 1, "role": "admin", "score": 90},
            {"id": 2, "role": "user", "score": 95},
            {"id": 3, "role": "admin", "score": 70},
            {"id": 4, "role": "admin", "score": 80.0},
        ]

        self.assertTrue(compiled.match(records[0]))
        self.assertFalse(compiled.match(records[1]))

        filtered = compiled.filter(r for r in records)
        self.assertIsInstance(filtered, list)
        self.assertEqual([r["id"] for r in filtered], [1, 4])

    def test_compiled_filter_is_immutable(self) -> None:
        compiled = compile_filter("a == 1")

        with self.assertRaises(FrozenInstanceError):
            compiled.expression = "a == 2"  # type: ignore[misc]

    def test_reject_non_mapping_record(self) -> None:
        compiled = compile_filter("a == 1")

        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("a == 1", ["not", "a", "mapping"])  # type: ignore[arg-type]

        with self.assertRaises(FilterEvaluationError):
            compiled.match("not a mapping")  # type: ignore[arg-type]


if __name__ == "__main__":
    unittest.main()
