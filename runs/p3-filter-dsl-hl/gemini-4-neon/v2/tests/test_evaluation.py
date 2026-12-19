"""Tests for filter DSL evaluation semantics and compiled filter reuse."""

from __future__ import annotations

from collections.abc import Iterator, Mapping
from dataclasses import FrozenInstanceError
from types import MappingProxyType
from typing import Any
import unittest

from filter_dsl import (
    CompiledFilter,
    FilterError,
    FilterEvaluationError,
    compile_filter,
    evaluate_filter,
)


class _CustomMapping(Mapping[str, Any]):
    """Minimal read-only Mapping implementation to verify Mapping protocol support."""

    def __init__(self, data: dict[str, Any]) -> None:
        self._data = data

    def __getitem__(self, key: str) -> Any:
        return self._data[key]

    def __iter__(self) -> Iterator[str]:
        return iter(self._data)

    def __len__(self) -> int:
        return len(self._data)


class TestFieldResolutionAndEquality(unittest.TestCase):
    """Dotted lookup, missing vs None distinction, and strict equality semantics."""

    def test_nested_mapping_lookup_and_non_mapping_intermediates(self) -> None:
        record = _CustomMapping(
            {
                "user": MappingProxyType({"profile": {"name": "Alice", "score": 10}}),
                "scalar": 42,
                "items": [{"name": "nested"}],
                "empty": None,
            }
        )

        self.assertTrue(evaluate_filter('user.profile.name == "Alice"', record))
        self.assertTrue(evaluate_filter("user.profile.score == 10", record))
        self.assertFalse(evaluate_filter("scalar.nested == 1", record))
        self.assertFalse(evaluate_filter("items.name == 'nested'", record))
        self.assertFalse(evaluate_filter("empty.child == null", record))
        self.assertTrue(evaluate_filter("empty.child != null", record))

    def test_missing_field_versus_present_none(self) -> None:
        missing_record: dict[str, Any] = {}
        present_none: dict[str, Any] = {"x": None}

        cases = [
            ("x == null", missing_record, False),
            ("x != null", missing_record, True),
            ("x == 1", missing_record, False),
            ("x != 1", missing_record, True),
            ("x < 1", missing_record, False),
            ("x <= 1", missing_record, False),
            ("x > 1", missing_record, False),
            ("x >= 1", missing_record, False),
            ("x in [null, 1]", missing_record, False),
            ("x contains 'a'", missing_record, False),
            ("x == null", present_none, True),
            ("x != null", present_none, False),
            ("x == false", present_none, False),
            ("x != false", present_none, True),
            ("x == 0", present_none, False),
            ("x in [null]", present_none, True),
            ("x in [false, 0]", present_none, False),
        ]

        for expr, rec, expected in cases:
            with self.subTest(expr=expr, record=rec):
                self.assertIs(evaluate_filter(expr, rec), expected)

    def test_strict_bool_and_numeric_equality(self) -> None:
        cases = [
            ("v == 1", True, False),
            ("v != 1", True, True),
            ("v == 1.0", True, False),
            ("v == 0", False, False),
            ("v == 0.0", False, False),
            ("v == true", 1, False),
            ("v == true", 1.0, False),
            ("v == false", 0, False),
            ("v == false", 0.0, False),
            ("v == true", True, True),
            ("v == false", False, True),
            ("v == 1.0", 1, True),
            ("v == 1", 1.0, True),
            ("v != 1.0", 1, False),
            ("v == '1'", 1, False),
        ]

        for expr, val, expected in cases:
            with self.subTest(expr=expr, val=val):
                self.assertIs(evaluate_filter(expr, {"v": val}), expected)


class TestOrderingMembershipContainment(unittest.TestCase):
    """Ordering comparisons, membership (`in`), and containment (`contains`)."""

    def test_valid_numeric_and_string_ordering(self) -> None:
        cases = [
            ("v < 10", 5, True),
            ("v < 10", 10, False),
            ("v <= 10", 10, True),
            ("v <= 10.0", 10, True),
            ("v > 2.5", 3, True),
            ("v >= -3.5", -3.5, True),
            ("v < 'b'", "a", True),
            ("v <= 'a'", "a", True),
            ("v > 'a'", "b", True),
            ("v >= 'abc'", "abd", True),
        ]

        for expr, val, expected in cases:
            with self.subTest(expr=expr, val=val):
                self.assertIs(evaluate_filter(expr, {"v": val}), expected)

    def test_invalid_ordering_types_raise_evaluation_error(self) -> None:
        cases = [
            ("v < 2", True),
            ("v <= 1", False),
            ("v < true", 1),
            ("v < true", False),
            ("v < 1", None),
            ("v <= null", None),
            ("v < null", 1),
            ("v < 10", "5"),
            ("v < '10'", 5),
            ("v > 1", [1, 2]),
            ("v >= 'a'", {"a": 1}),
        ]

        for expr, val in cases:
            with self.subTest(expr=expr, val=val):
                with self.assertRaises(FilterEvaluationError) as ctx:
                    evaluate_filter(expr, {"v": val})
                self.assertIsInstance(ctx.exception, FilterError)
                self.assertTrue(ctx.exception.message)

    def test_membership_in_with_strict_equality(self) -> None:
        cases = [
            ("v in [1, 2, 3]", True, False),
            ("v in [0, 1]", False, False),
            ("v in [true, false]", 1, False),
            ("v in [1.0, 2.0]", 1, True),
            ("v in [1, 2]", 2.0, True),
            ("v in [true, 'yes']", True, True),
            ("v in [null, 'none']", None, True),
            ("v in []", 1, False),
            ("v in []", None, False),
        ]

        for expr, val, expected in cases:
            with self.subTest(expr=expr, val=val):
                self.assertIs(evaluate_filter(expr, {"v": val}), expected)

    def test_contains_on_strings_lists_tuples_and_errors(self) -> None:
        valid_cases = [
            ("v contains 'ell'", "hello", True),
            ("v contains ''", "hello", True),
            ("v contains 'xyz'", "hello", False),
            ("v contains 'a'", ["a", "b"], True),
            ("v contains 'c'", ("a", "b"), False),
            ("v contains 1.0", [1, 2], True),
            ("v contains 1", [True, False], False),
            ("v contains true", [1, 0], False),
            ("v contains true", (True, False), True),
            ("v contains null", [1, None], True),
        ]

        for expr, val, expected in valid_cases:
            with self.subTest(expr=expr, val=val):
                self.assertIs(evaluate_filter(expr, {"v": val}), expected)

        error_cases = [
            ("v contains 1", "123"),
            ("v contains true", "true"),
            ("v contains null", "null"),
            ("v contains 1", 123),
            ("v contains 1.5", 1.5),
            ("v contains true", True),
            ("v contains 'a'", None),
            ("v contains 'a'", {"a": 1}),
            ("v contains 'a'", {"a", "b"}),
        ]

        for expr, val in error_cases:
            with self.subTest(expr=expr, val=val):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_filter(expr, {"v": val})


class TestBooleanLogicAndShortCircuit(unittest.TestCase):
    """Boolean operators and short-circuiting over runtime evaluation errors."""

    def test_short_circuit_skips_right_side_errors(self) -> None:
        record = {"active": False, "enabled": True, "score": "bad", "meta": 123}

        self.assertFalse(
            evaluate_filter("active == true AND score > 10", record)
        )
        self.assertFalse(
            evaluate_filter("active == true AND meta contains 'x'", record)
        )
        self.assertTrue(
            evaluate_filter("enabled == true OR score > 10", record)
        )
        self.assertTrue(
            evaluate_filter("enabled == true OR meta contains 'x'", record)
        )

        # Without short-circuiting, the right-hand error must surface.
        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("enabled == true AND score > 10", record)
        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("active == true OR score > 10", record)


class TestCompiledFilter(unittest.TestCase):
    """Compiling once, reusing across records, filtering iterables, and immutability."""

    def test_reuse_matches_and_filter_iterable(self) -> None:
        compiled = compile_filter("age >= 18 AND role in ['admin', 'editor']")
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, "age >= 18 AND role in ['admin', 'editor']")

        records = [
            {"id": 1, "age": 25, "role": "admin"},
            {"id": 2, "age": 17, "role": "admin"},
            {"id": 3, "age": 30, "role": "viewer"},
            {"id": 4, "age": 18, "role": "editor"},
        ]

        self.assertTrue(compiled.matches(records[0]))
        self.assertFalse(compiled.matches(records[1]))

        # Pass a single-pass generator to ensure filter() consumes any Iterable and returns a list.
        filtered = compiled.filter(r for r in records)
        self.assertIsInstance(filtered, list)
        self.assertEqual([r["id"] for r in filtered], [1, 4])

    def test_compiled_filter_is_immutable(self) -> None:
        compiled = compile_filter("a == 1")
        with self.assertRaises((FrozenInstanceError, AttributeError)):
            compiled.source = "b == 2"  # type: ignore[misc]


if __name__ == "__main__":
    unittest.main()
