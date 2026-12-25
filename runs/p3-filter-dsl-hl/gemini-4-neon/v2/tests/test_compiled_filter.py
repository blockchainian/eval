from __future__ import annotations

from dataclasses import FrozenInstanceError
import unittest

from filter_dsl import (
    CompiledFilter,
    FilterError,
    FilterEvaluationError,
    FilterSyntaxError,
    compile_filter,
    evaluate_filter,
)


class ErrorHierarchyTests(unittest.TestCase):
    """Tests for the exception hierarchy and structured error attributes."""

    def test_exception_inheritance(self) -> None:
        self.assertTrue(issubclass(FilterSyntaxError, FilterError))
        self.assertTrue(issubclass(FilterEvaluationError, FilterError))

    def test_error_attributes_are_populated(self) -> None:
        with self.assertRaises(FilterSyntaxError) as syntax_context:
            compile_filter("a = 1")
        self.assertIsInstance(syntax_context.exception.message, str)
        self.assertTrue(syntax_context.exception.message)
        self.assertEqual(syntax_context.exception.offset, 2)

        with self.assertRaises(FilterEvaluationError) as eval_context:
            evaluate_filter("a < 1", {"a": None})
        self.assertIsInstance(eval_context.exception.message, str)
        self.assertTrue(eval_context.exception.message)


class CompiledFilterApiTests(unittest.TestCase):
    """Tests for CompiledFilter immutability, reuse, and iterable filtering."""

    def test_compiled_filter_is_immutable(self) -> None:
        compiled = compile_filter("score >= 10")
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, "score >= 10")

        with self.assertRaises((FrozenInstanceError, AttributeError)):
            compiled.source = "score >= 20"  # type: ignore[misc]

    def test_compiled_filter_is_reusable_across_matches_calls(self) -> None:
        compiled = compile_filter("role == 'admin' AND active == true")
        self.assertTrue(compiled.matches({"role": "admin", "active": True}))
        self.assertFalse(compiled.matches({"role": "admin", "active": False}))
        self.assertFalse(compiled.matches({"role": "viewer", "active": True}))

    def test_filter_records_accepts_generator_and_preserves_order(self) -> None:
        compiled = compile_filter("tier in ['gold', 'platinum'] AND score >= 50")
        records = [
            {"id": 1, "tier": "silver", "score": 90},
            {"id": 2, "tier": "gold", "score": 60},
            {"id": 3, "tier": "platinum", "score": 40},
            {"id": 4, "tier": "platinum", "score": 80},
            {"id": 5, "tier": "gold", "score": 50},
        ]

        matched = compiled.filter_records(record for record in records)

        self.assertIsInstance(matched, list)
        self.assertEqual([record["id"] for record in matched], [2, 4, 5])


if __name__ == "__main__":
    unittest.main()
