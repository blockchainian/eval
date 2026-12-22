"""Unit tests for evaluation semantics, strict types, short-circuiting, and compiled filters."""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Iterator, Mapping
from typing import Any
import unittest

from filter_dsl import (
    CompiledFilter,
    FilterError,
    FilterEvaluationError,
    compile_filter,
    evaluate_filter,
)


class _ReadOnlyMapping(Mapping[str, Any]):
    """Minimal custom Mapping implementation for protocol testing."""

    def __init__(self, backing: dict[str, Any]) -> None:
        self._backing = backing

    def __getitem__(self, key: str) -> Any:
        return self._backing[key]

    def __iter__(self) -> Iterator[str]:
        return iter(self._backing)

    def __len__(self) -> int:
        return len(self._backing)


class TestFieldResolution(unittest.TestCase):
    """Tests for dotted field path resolution across mappings."""

    def test_nested_mapping_lookup(self) -> None:
        record = _ReadOnlyMapping({"user": _ReadOnlyMapping({"profile": {"age": 28}})})
        self.assertTrue(evaluate_filter("user.profile.age == 28", record))

    def test_non_mapping_intermediate_treated_as_missing(self) -> None:
        for intermediate in (None, 42, "text", [1, 2], True):
            with self.subTest(intermediate=intermediate):
                record = {"user": intermediate}
                self.assertFalse(evaluate_filter("user.name == null", record))
                self.assertTrue(evaluate_filter("user.name != null", record))

    def test_defaultdict_is_not_mutated_on_missing_key(self) -> None:
        record: defaultdict[str, int] = defaultdict(int)
        self.assertFalse(evaluate_filter("missing == 0", record))
        self.assertNotIn("missing", record)


class TestStrictEquality(unittest.TestCase):
    """Tests for strict == and != semantics."""

    def test_booleans_never_equal_numbers(self) -> None:
        self.assertFalse(evaluate_filter("flag == 1", {"flag": True}))
        self.assertFalse(evaluate_filter("flag == 1.0", {"flag": True}))
        self.assertFalse(evaluate_filter("flag == 0", {"flag": False}))
        self.assertFalse(evaluate_filter("flag == 0.0", {"flag": False}))
        self.assertFalse(evaluate_filter("count == true", {"count": 1}))
        self.assertFalse(evaluate_filter("count == false", {"count": 0}))
        self.assertFalse(evaluate_filter("ratio == true", {"ratio": 1.0}))

        self.assertTrue(evaluate_filter("flag != 1", {"flag": True}))
        self.assertTrue(evaluate_filter("count != true", {"count": 1}))

    def test_int_and_float_numeric_equality_preserved(self) -> None:
        self.assertTrue(evaluate_filter("x == 1.0", {"x": 1}))
        self.assertTrue(evaluate_filter("x == 1", {"x": 1.0}))
        self.assertFalse(evaluate_filter("x != 1.0", {"x": 1}))

    def test_missing_vs_present_none(self) -> None:
        missing_record: dict[str, Any] = {}
        present_none_record: dict[str, Any] = {"x": None}

        self.assertFalse(evaluate_filter("x == null", missing_record))
        self.assertTrue(evaluate_filter("x != null", missing_record))
        self.assertFalse(evaluate_filter("x == 1", missing_record))
        self.assertTrue(evaluate_filter("x != 1", missing_record))

        self.assertTrue(evaluate_filter("x == null", present_none_record))
        self.assertFalse(evaluate_filter("x != null", present_none_record))
        self.assertFalse(evaluate_filter("x == false", present_none_record))
        self.assertTrue(evaluate_filter("x != false", present_none_record))


class TestOrderingComparisons(unittest.TestCase):
    """Tests for <, <=, >, >= semantics and type errors."""

    def test_numeric_ordering_int_and_float(self) -> None:
        record = {"i": 5, "f": 5.5}
        self.assertTrue(evaluate_filter("i < 6", record))
        self.assertTrue(evaluate_filter("i <= 5.0", record))
        self.assertTrue(evaluate_filter("f > 5", record))
        self.assertTrue(evaluate_filter("f >= 5.5", record))
        self.assertFalse(evaluate_filter("i > 5.0", record))

    def test_string_ordering(self) -> None:
        record = {"word": "banana"}
        self.assertTrue(evaluate_filter("word > 'apple'", record))
        self.assertTrue(evaluate_filter("word >= 'banana'", record))
        self.assertTrue(evaluate_filter("word < 'cherry'", record))
        self.assertTrue(evaluate_filter("word <= 'banana'", record))
        self.assertFalse(evaluate_filter("word < 'apple'", record))

    def test_missing_field_evaluates_to_false(self) -> None:
        for op in ("<", "<=", ">", ">="):
            with self.subTest(op=op):
                self.assertFalse(evaluate_filter(f"missing {op} 10", {}))
                self.assertFalse(evaluate_filter(f"missing {op} null", {}))

    def test_invalid_ordering_operand_types_raise_evaluation_error(self) -> None:
        cases = [
            ("x < 2", {"x": True}),
            ("x <= 1", {"x": False}),
            ("x < true", {"x": 1}),
            ("x < true", {"x": False}),
            ("x < 1", {"x": None}),
            ("x < null", {"x": 1}),
            ("x < 1", {"x": "1"}),
            ("x < '1'", {"x": 1}),
            ("x < 1", {"x": [1]}),
            ("x > 0", {"x": {"a": 1}}),
        ]
        for expression, record in cases:
            with self.subTest(expression=expression, record=record):
                with self.assertRaises(FilterEvaluationError) as ctx:
                    evaluate_filter(expression, record)
                self.assertIsInstance(ctx.exception, FilterError)
                self.assertTrue(ctx.exception.message)


class TestMembershipIn(unittest.TestCase):
    """Tests for the 'in' operator."""

    def test_in_uses_strict_equality(self) -> None:
        self.assertFalse(evaluate_filter("x in [1, 2]", {"x": True}))
        self.assertFalse(evaluate_filter("x in [true, false]", {"x": 1}))
        self.assertTrue(evaluate_filter("x in [1.0, 2.0]", {"x": 1}))
        self.assertTrue(evaluate_filter("x in [null, 'a']", {"x": None}))

    def test_missing_field_in_returns_false(self) -> None:
        self.assertFalse(evaluate_filter("x in [null]", {}))
        self.assertFalse(evaluate_filter("x in []", {}))


class TestContains(unittest.TestCase):
    """Tests for the 'contains' operator."""

    def test_contains_on_string(self) -> None:
        record = {"title": "hello world"}
        self.assertTrue(evaluate_filter("title contains 'world'", record))
        self.assertFalse(evaluate_filter("title contains 'WORLD'", record))

    def test_contains_on_string_with_non_string_literal_raises(self) -> None:
        for literal in ("1", "true", "null", "1.5"):
            with self.subTest(literal=literal):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_filter(f"title contains {literal}", {"title": "123"})

    def test_contains_on_list_and_tuple_with_strict_equality(self) -> None:
        list_record = {"items": [1, "a", True, None]}
        tuple_record = {"items": (1.0, False)}

        self.assertTrue(evaluate_filter("items contains 1.0", list_record))
        self.assertTrue(evaluate_filter("items contains true", list_record))
        self.assertTrue(evaluate_filter("items contains null", list_record))
        self.assertFalse(evaluate_filter("items contains 0", tuple_record))
        self.assertTrue(evaluate_filter("items contains false", tuple_record))
        self.assertFalse(evaluate_filter("items contains true", {"items": [1]}))

    def test_contains_on_missing_field_returns_false(self) -> None:
        self.assertFalse(evaluate_filter("missing contains 'a'", {}))
        self.assertFalse(evaluate_filter("missing contains 1", {}))

    def test_contains_on_unsupported_field_types_raises(self) -> None:
        for value in (42, 3.14, True, None, {"a": 1}, {1, 2}):
            with self.subTest(value=value):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_filter("field contains 1", {"field": value})


class TestShortCircuiting(unittest.TestCase):
    """Tests for AND/OR short-circuit evaluation."""

    def test_and_short_circuits_and_skips_right_error(self) -> None:
        record = {"kind": "guest", "age": "not-a-number"}
        self.assertFalse(evaluate_filter("kind == 'member' AND age > 18", record))

    def test_or_short_circuits_and_skips_right_error(self) -> None:
        record = {"is_admin": True, "age": "not-a-number"}
        self.assertTrue(evaluate_filter("is_admin == true OR age > 18", record))

    def test_and_evaluates_right_when_left_is_true(self) -> None:
        record = {"kind": "member", "age": "not-a-number"}
        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("kind == 'member' AND age > 18", record)

    def test_or_evaluates_right_when_left_is_false(self) -> None:
        record = {"is_admin": False, "age": "not-a-number"}
        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("is_admin == true OR age > 18", record)


class TestCompiledFilter(unittest.TestCase):
    """Tests for reusable, immutable CompiledFilter objects."""

    def test_compile_once_and_reuse_across_records_and_iterables(self) -> None:
        compiled = compile_filter("active == true AND score >= 10")
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, "active == true AND score >= 10")

        records = [
            {"id": 1, "active": True, "score": 15},
            {"id": 2, "active": False, "score": 20},
            {"id": 3, "active": True, "score": 10.0},
            {"id": 4, "active": True, "score": 9},
        ]
        self.assertTrue(compiled.matches(records[0]))
        self.assertFalse(compiled.matches(records[1]))

        # Pass a generator to verify arbitrary iterables are supported and return a list.
        matched = compiled.filter_records(record for record in records)
        self.assertIsInstance(matched, list)
        self.assertEqual([r["id"] for r in matched], [1, 3])

    def test_compiled_filter_is_immutable(self) -> None:
        compiled = compile_filter("x == 1")
        with self.assertRaises(AttributeError):
            compiled.source = "x == 2"  # type: ignore[misc]


if __name__ == "__main__":
    unittest.main()
