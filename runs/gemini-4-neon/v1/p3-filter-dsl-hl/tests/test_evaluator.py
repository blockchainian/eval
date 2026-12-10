from __future__ import annotations

import unittest
from dataclasses import FrozenInstanceError
from types import MappingProxyType
from typing import Any

from filter_dsl import (
    CompiledFilter,
    FilterError,
    FilterEvalError,
    compile_filter,
    evaluate,
)


class TestEvaluator(unittest.TestCase):
    def test_nested_field_resolution_and_non_mapping_intermediates(self) -> None:
        record: dict[str, Any] = {
            "user": MappingProxyType({"profile": {"age": 30, "name": "Ada"}}),
            "scalar": 42,
            "items": [1, 2, 3],
            "empty": None,
        }
        self.assertTrue(evaluate("user.profile.age == 30", record))
        self.assertTrue(evaluate("user.profile.name == 'Ada'", record))
        self.assertFalse(evaluate("user.profile.missing == 1", record))
        self.assertFalse(evaluate("scalar.sub == 1", record))
        self.assertFalse(evaluate("items.first == 1", record))
        self.assertFalse(evaluate("empty.sub == null", record))
        self.assertTrue(evaluate("empty.sub != null", record))

    def test_missing_vs_present_none(self) -> None:
        missing_record: dict[str, Any] = {}
        present_none: dict[str, Any] = {"x": None}

        # Missing field: == is always False (including null), != is always True (including null)
        self.assertFalse(evaluate("x == null", missing_record))
        self.assertFalse(evaluate("x == 1", missing_record))
        self.assertTrue(evaluate("x != null", missing_record))
        self.assertTrue(evaluate("x != 1", missing_record))

        # Present None: == null is True, != null is False
        self.assertTrue(evaluate("x == null", present_none))
        self.assertFalse(evaluate("x != null", present_none))
        self.assertFalse(evaluate("x == 0", present_none))
        self.assertFalse(evaluate("x == false", present_none))
        self.assertTrue(evaluate("x != false", present_none))

    def test_strict_equality_bool_vs_numbers(self) -> None:
        self.assertFalse(evaluate("flag == 1", {"flag": True}))
        self.assertFalse(evaluate("flag == 1.0", {"flag": True}))
        self.assertFalse(evaluate("flag == 0", {"flag": False}))
        self.assertFalse(evaluate("flag == 0.0", {"flag": False}))
        self.assertTrue(evaluate("flag != 1", {"flag": True}))
        self.assertTrue(evaluate("flag != 0", {"flag": False}))

        self.assertFalse(evaluate("n == true", {"n": 1}))
        self.assertFalse(evaluate("n == true", {"n": 1.0}))
        self.assertFalse(evaluate("n == false", {"n": 0}))
        self.assertFalse(evaluate("n == false", {"n": 0.0}))

        # Numeric equality between int and float is preserved
        self.assertTrue(evaluate("n == 1.0", {"n": 1}))
        self.assertTrue(evaluate("n == 1", {"n": 1.0}))
        self.assertFalse(evaluate("n != 1.0", {"n": 1}))

        # Bool to bool equality works
        self.assertTrue(evaluate("flag == true", {"flag": True}))
        self.assertTrue(evaluate("flag == false", {"flag": False}))
        self.assertFalse(evaluate("flag == false", {"flag": True}))

    def test_ordering_comparisons(self) -> None:
        # Numeric ordering (int and float mix)
        self.assertTrue(evaluate("n < 10", {"n": 5}))
        self.assertTrue(evaluate("n <= 5.0", {"n": 5}))
        self.assertTrue(evaluate("n > 4.5", {"n": 5}))
        self.assertTrue(evaluate("n >= 5", {"n": 5.0}))
        self.assertFalse(evaluate("n < 5", {"n": 5}))

        # String ordering
        self.assertTrue(evaluate("s < 'b'", {"s": "a"}))
        self.assertTrue(evaluate("s <= 'a'", {"s": "a"}))
        self.assertTrue(evaluate("s > 'a'", {"s": "b"}))
        self.assertTrue(evaluate("s >= 'b'", {"s": "b"}))

        # Missing field evaluates to False without error
        for op in ("<", "<=", ">", ">="):
            self.assertFalse(evaluate(f"missing {op} 10", {}))
            self.assertFalse(evaluate(f"missing {op} 'z'", {}))
            self.assertFalse(evaluate(f"missing {op} null", {}))

    def test_ordering_evaluation_errors(self) -> None:
        invalid_cases: list[tuple[str, dict[str, Any]]] = [
            ("x < 1", {"x": True}),
            ("x >= 0", {"x": False}),
            ("x < true", {"x": 1}),
            ("x <= true", {"x": False}),
            ("x < 1", {"x": None}),
            ("x < null", {"x": 1}),
            ("x < null", {"x": None}),
            ("x < 1", {"x": "1"}),
            ("x > '1'", {"x": 1}),
            ("x < 1", {"x": [1]}),
            ("x < 1", {"x": {"a": 1}}),
        ]
        for expr, rec in invalid_cases:
            with self.subTest(expr=expr, rec=rec):
                with self.assertRaises(FilterEvalError) as ctx:
                    evaluate(expr, rec)
                self.assertIsInstance(ctx.exception, FilterError)
                self.assertTrue(len(ctx.exception.message) > 0)

    def test_membership_in(self) -> None:
        self.assertTrue(evaluate("x in [1, 2, 3]", {"x": 2}))
        self.assertTrue(evaluate("x in [1.0, 2.0]", {"x": 1}))
        self.assertFalse(evaluate("x in []", {"x": 1}))
        self.assertFalse(evaluate("x in [1, 2]", {}))
        self.assertFalse(evaluate("x in [null]", {}))
        self.assertTrue(evaluate("x in [null, 1]", {"x": None}))

        # Strict equality in `in`
        self.assertFalse(evaluate("x in [1, 0]", {"x": True}))
        self.assertFalse(evaluate("x in [1, 0]", {"x": False}))
        self.assertFalse(evaluate("x in [true, false]", {"x": 1}))
        self.assertFalse(evaluate("x in [true, false]", {"x": 0}))
        self.assertTrue(evaluate("x in [true, 2]", {"x": True}))

    def test_contains(self) -> None:
        # Missing field -> False
        self.assertFalse(evaluate("tags contains 'a'", {}))
        self.assertFalse(evaluate("tags contains 1", {}))

        # String substring matching
        self.assertTrue(evaluate("msg contains 'world'", {"msg": "hello world"}))
        self.assertFalse(evaluate("msg contains 'mars'", {"msg": "hello world"}))
        self.assertTrue(evaluate("msg contains ''", {"msg": "abc"}))

        # String with non-string RHS -> FilterEvalError
        for rhs in ("1", "true", "null", "1.5"):
            with self.assertRaises(FilterEvalError):
                evaluate(f"msg contains {rhs}", {"msg": "hello"})

        # List and tuple membership with strict equality
        self.assertTrue(evaluate("tags contains 'py'", {"tags": ["py", "rust"]}))
        self.assertTrue(evaluate("tags contains 'py'", {"tags": ("py", "rust")}))
        self.assertTrue(evaluate("nums contains 1.0", {"nums": [1, 2]}))
        self.assertFalse(evaluate("nums contains true", {"nums": [1, 2]}))
        self.assertFalse(evaluate("flags contains 1", {"flags": [True, False]}))
        self.assertTrue(evaluate("flags contains true", {"flags": (True, False)}))
        self.assertTrue(evaluate("vals contains null", {"vals": [None, 1]}))

        # Invalid LHS types -> FilterEvalError
        for bad_val in (42, 3.14, True, None, {"a": 1}):
            with self.subTest(bad_val=bad_val):
                with self.assertRaises(FilterEvalError):
                    evaluate("x contains 'a'", {"x": bad_val})

    def test_boolean_logic_and_short_circuiting(self) -> None:
        # NOT
        self.assertTrue(evaluate("NOT a == 1", {"a": 2}))
        self.assertFalse(evaluate("NOT NOT a == 1", {"a": 2}))
        self.assertTrue(evaluate("NOT NOT a == 1", {"a": 1}))

        # AND short-circuits: right side would raise FilterEvalError if evaluated
        self.assertFalse(evaluate("a == 1 AND b < 5", {"a": 2, "b": "not-a-number"}))
        with self.assertRaises(FilterEvalError):
            evaluate("a == 1 AND b < 5", {"a": 1, "b": "not-a-number"})

        # OR short-circuits: right side would raise FilterEvalError if evaluated
        self.assertTrue(evaluate("a == 1 OR b < 5", {"a": 1, "b": "not-a-number"}))
        with self.assertRaises(FilterEvalError):
            evaluate("a == 1 OR b < 5", {"a": 2, "b": "not-a-number"})

        # Chained left-associative short-circuiting
        self.assertFalse(
            evaluate("a == 1 AND b == 2 AND c contains 'x'", {"a": 1, "b": 99, "c": 123})
        )
        self.assertTrue(
            evaluate("a == 1 OR b == 2 OR c contains 'x'", {"a": 0, "b": 2, "c": 123})
        )

    def test_compiled_filter_reusable_immutable_and_filtering(self) -> None:
        flt = compile_filter("user.active == true AND score >= 10")
        self.assertIsInstance(flt, CompiledFilter)
        self.assertEqual(flt.expression, "user.active == true AND score >= 10")

        # Immutable
        with self.assertRaises((FrozenInstanceError, AttributeError)):
            flt.expression = "other"  # type: ignore[misc]

        records = [
            {"id": 1, "user": {"active": True}, "score": 15},
            {"id": 2, "user": {"active": False}, "score": 20},
            {"id": 3, "user": {"active": True}, "score": 9.5},
            {"id": 4, "user": {"active": True}, "score": 10.0},
        ]

        # Single record matching
        self.assertTrue(flt.matches(records[0]))
        self.assertFalse(flt.matches(records[1]))

        # Filtering an iterable (generator) into a list
        matched = flt.filter(r for r in records)
        self.assertIsInstance(matched, list)
        self.assertEqual([r["id"] for r in matched], [1, 4])

        # Reusable across multiple calls
        matched_again = flt.filter(records)
        self.assertEqual(matched_again, matched)


if __name__ == "__main__":
    unittest.main()
