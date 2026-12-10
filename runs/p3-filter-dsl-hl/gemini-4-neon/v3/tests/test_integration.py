from __future__ import annotations

from collections.abc import Iterator, Mapping
from dataclasses import FrozenInstanceError
from typing import Any
import unittest

from filter_dsl import (
    CompiledFilter,
    FilterError,
    FilterEvaluationError,
    FilterSyntaxError,
    compile_filter,
    evaluate_filter,
)


class _ReadOnlyRecord(Mapping[str, Any]):
    """Minimal Mapping implementation for verifying non-dict records."""

    def __init__(self, data: dict[str, Any]) -> None:
        self._data = data

    def __getitem__(self, key: str) -> Any:
        return self._data[key]

    def __iter__(self) -> Iterator[str]:
        return iter(self._data)

    def __len__(self) -> int:
        return len(self._data)


class TestEvaluateFilterEndToEnd(unittest.TestCase):
    """End-to-end tests for one-shot filter evaluation."""

    def test_complex_nested_expression(self) -> None:
        expression = (
            '(user.role in ["admin", "editor"] and user.age >= 18) '
            'or (not user.suspended == true and user.tags contains "vip")'
        )

        self.assertTrue(
            evaluate_filter(
                expression,
                {"user": {"role": "admin", "age": 21, "suspended": True, "tags": []}},
            )
        )
        self.assertTrue(
            evaluate_filter(
                expression,
                {"user": {"role": "guest", "age": 12, "suspended": False, "tags": ("vip",)}},
            )
        )
        self.assertFalse(
            evaluate_filter(
                expression,
                {"user": {"role": "guest", "age": 30, "suspended": True, "tags": ["vip"]}},
            )
        )

    def test_short_circuit_skips_runtime_type_error_end_to_end(self) -> None:
        record = {"active": False, "score": "not-a-number"}

        self.assertFalse(evaluate_filter("active == true AND score > 10", record))
        self.assertTrue(evaluate_filter("active == false OR score > 10", record))

    def test_strict_bool_vs_number_and_missing_vs_null_end_to_end(self) -> None:
        self.assertFalse(evaluate_filter("flag == 1", {"flag": True}))
        self.assertFalse(evaluate_filter("count == false", {"count": 0}))
        self.assertTrue(evaluate_filter("count == 1.0", {"count": 1}))
        self.assertFalse(evaluate_filter("missing == null", {}))
        self.assertTrue(evaluate_filter("missing != null", {}))
        self.assertTrue(evaluate_filter("present == null", {"present": None}))
        self.assertFalse(evaluate_filter("present != null", {"present": None}))

    def test_custom_mapping_record_support(self) -> None:
        record = _ReadOnlyRecord({"meta": _ReadOnlyRecord({"name": "alpha-1"})})

        self.assertTrue(evaluate_filter('meta.name contains "alpha"', record))


class TestCompiledFilter(unittest.TestCase):
    """Tests for compiling, reusing, and protecting CompiledFilter instances."""

    def test_compile_and_reuse_across_single_records(self) -> None:
        compiled = compile_filter('status == "ok" and latency <= 250.5')

        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, 'status == "ok" and latency <= 250.5')
        self.assertTrue(compiled.match({"status": "ok", "latency": 200}))
        self.assertTrue(compiled.match({"status": "ok", "latency": 250.5}))
        self.assertFalse(compiled.match({"status": "ok", "latency": 250.6}))
        self.assertFalse(compiled.match({"status": "err", "latency": 10}))

    def test_filter_iterable_and_generator_into_list(self) -> None:
        compiled = compile_filter("tier in [1, 2] and not archived == true")
        records = [
            {"id": 1, "tier": 1, "archived": False},
            {"id": 2, "tier": 3, "archived": False},
            {"id": 3, "tier": 2, "archived": True},
            {"id": 4, "tier": 2.0, "archived": False},
            {"id": 5, "tier": True, "archived": False},
        ]

        result = compiled.filter(record for record in records)

        self.assertIsInstance(result, list)
        self.assertEqual([item["id"] for item in result], [1, 4])

    def test_compiled_filter_is_immutable(self) -> None:
        compiled = compile_filter("x in [1, 2]")

        with self.assertRaises(FrozenInstanceError):
            compiled.source = "y == 1"  # type: ignore[misc]

        with self.assertRaises(FrozenInstanceError):
            compiled.ast = compile_filter("y == 1").ast  # type: ignore[misc]


class TestErrorHierarchy(unittest.TestCase):
    """Tests for structured exception inheritance and attributes."""

    def test_syntax_error_inherits_from_filter_error_with_offset(self) -> None:
        with self.assertRaises(FilterSyntaxError) as ctx:
            compile_filter("x = 1")

        self.assertIsInstance(ctx.exception, FilterError)
        self.assertEqual(ctx.exception.offset, 2)
        self.assertTrue(ctx.exception.message)

    def test_evaluation_error_inherits_from_filter_error(self) -> None:
        with self.assertRaises(FilterEvaluationError) as ctx:
            evaluate_filter("age > 18", {"age": "twenty"})

        self.assertIsInstance(ctx.exception, FilterError)
        self.assertTrue(ctx.exception.message)


if __name__ == "__main__":
    unittest.main()
