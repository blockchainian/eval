from __future__ import annotations

from dataclasses import FrozenInstanceError
import unittest
from typing import Any

from filter_dsl import (
    CompiledFilter,
    FilterError,
    FilterEvaluationError,
    FilterSyntaxError,
    compile_filter,
    evaluate,
)


class TestCompiledFilter(unittest.TestCase):
    def test_compile_and_reuse_across_records(self) -> None:
        compiled = compile_filter('user.active == true AND score >= 80')
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.expression, 'user.active == true AND score >= 80')

        r1 = {"user": {"active": True}, "score": 95}
        r2 = {"user": {"active": False}, "score": 95}
        r3 = {"user": {"active": True}, "score": 79.5}
        r4 = {"user": {"active": True}, "score": 80.0}

        self.assertTrue(compiled.matches(r1))
        self.assertFalse(compiled.matches(r2))
        self.assertFalse(compiled.matches(r3))
        self.assertTrue(compiled.matches(r4))

    def test_filter_iterable_into_list(self) -> None:
        compiled = compile_filter('role in ["admin", "editor"] AND NOT suspended == true')
        records: list[dict[str, Any]] = [
            {"id": 1, "role": "admin", "suspended": False},
            {"id": 2, "role": "viewer", "suspended": False},
            {"id": 3, "role": "editor", "suspended": True},
            {"id": 4, "role": "editor"},
        ]

        result = compiled.filter(record for record in records)
        self.assertIsInstance(result, list)
        self.assertEqual(result, [records[0], records[3]])
        self.assertIs(result[0], records[0])
        self.assertIs(result[1], records[3])

    def test_compiled_filter_is_immutable(self) -> None:
        compiled = compile_filter("x == 1")
        with self.assertRaises((FrozenInstanceError, AttributeError)):
            compiled.expression = "x == 2"  # type: ignore[misc]

    def test_error_hierarchy_and_one_shot_evaluate(self) -> None:
        self.assertTrue(issubclass(FilterSyntaxError, FilterError))
        self.assertTrue(issubclass(FilterEvaluationError, FilterError))
        self.assertTrue(evaluate("x == 1", {"x": 1}))


if __name__ == "__main__":
    unittest.main()
