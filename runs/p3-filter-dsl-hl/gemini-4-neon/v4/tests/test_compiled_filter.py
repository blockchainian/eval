"""Tests for reusable, immutable CompiledFilter objects."""

from __future__ import annotations

import unittest

from filter_dsl import CompiledFilter, compile_filter, evaluate_filter


class TestCompiledFilter(unittest.TestCase):
    """Compilation, immutability, single-record matching, and iterable filtering."""

    def test_compiled_filter_matches_single_records_repeatedly(self) -> None:
        compiled = compile_filter("user.age >= 18 AND status in ['active', 'trial']")

        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(
            compiled.source,
            "user.age >= 18 AND status in ['active', 'trial']",
        )

        adult_active = {"user": {"age": 25}, "status": "active"}
        minor_active = {"user": {"age": 16}, "status": "active"}
        adult_paused = {"user": {"age": 30}, "status": "paused"}

        self.assertTrue(compiled.matches(adult_active))
        self.assertFalse(compiled.matches(minor_active))
        self.assertFalse(compiled.matches(adult_paused))
        # Reusable across multiple evaluations
        self.assertTrue(compiled.matches(adult_active))

    def test_compiled_filter_filters_iterable_into_list(self) -> None:
        compiled = compile_filter("score > 50 AND tags contains 'python'")
        records = [
            {"id": 1, "score": 80, "tags": ["python", "dsl"]},
            {"id": 2, "score": 40, "tags": ["python"]},
            {"id": 3, "score": 95, "tags": ("rust", "python")},
            {"id": 4, "score": 90, "tags": ["go"]},
        ]

        record_stream = (record for record in records)
        matched = compiled.filter(record_stream)

        self.assertIsInstance(matched, list)
        self.assertEqual([record["id"] for record in matched], [1, 3])
        self.assertIs(matched[0], records[0])
        self.assertIs(matched[1], records[2])

    def test_compiled_filter_is_immutable(self) -> None:
        compiled = compile_filter("x == 1")

        with self.assertRaises(AttributeError):
            compiled.source = "x == 2"  # type: ignore[misc]

    def test_evaluate_filter_matches_compiled_filter(self) -> None:
        expression = "NOT (role == 'guest') AND level >= 2"
        compiled = compile_filter(expression)
        records = [
            {"role": "admin", "level": 3},
            {"role": "guest", "level": 5},
            {"role": "member", "level": 1},
            {"level": 2},
        ]

        for record in records:
            with self.subTest(record=record):
                self.assertEqual(
                    evaluate_filter(expression, record),
                    compiled.matches(record),
                )


if __name__ == "__main__":
    unittest.main()
