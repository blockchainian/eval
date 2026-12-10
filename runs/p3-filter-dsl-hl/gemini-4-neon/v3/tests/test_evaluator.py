from __future__ import annotations

import unittest
from collections.abc import Iterator, Mapping
from typing import Any

from filter_dsl.ast_nodes import AndExpr, ComparisonExpr, NotExpr, OrExpr
from filter_dsl.errors import FilterEvaluationError
from filter_dsl.evaluator import evaluate_expr


class _ReadOnlyMapping(Mapping[str, Any]):
    """Minimal custom Mapping implementation for testing non-dict records."""

    def __init__(self, data: dict[str, Any]) -> None:
        self._data = data

    def __getitem__(self, key: str) -> Any:
        return self._data[key]

    def __iter__(self) -> Iterator[str]:
        return iter(self._data)

    def __len__(self) -> int:
        return len(self._data)


class TestFieldResolution(unittest.TestCase):
    def test_top_level_field(self) -> None:
        expr = ComparisonExpr(("status",), "==", "active")
        self.assertTrue(evaluate_expr(expr, {"status": "active"}))
        self.assertFalse(evaluate_expr(expr, {"status": "inactive"}))

    def test_nested_field_resolution(self) -> None:
        record = {"user": {"profile": {"age": 30}}}
        expr = ComparisonExpr(("user", "profile", "age"), "==", 30)
        self.assertTrue(evaluate_expr(expr, record))

    def test_non_mapping_intermediates_treated_as_missing(self) -> None:
        expr_eq = ComparisonExpr(("user", "profile", "age"), "==", None)
        expr_ne = ComparisonExpr(("user", "profile", "age"), "!=", None)

        for intermediate in (None, 42, "text", ["a", "b"], True):
            record: dict[str, Any] = {"user": intermediate}
            self.assertFalse(evaluate_expr(expr_eq, record))
            self.assertTrue(evaluate_expr(expr_ne, record))

    def test_custom_mapping_subclass(self) -> None:
        record = _ReadOnlyMapping({"nested": _ReadOnlyMapping({"score": 99})})
        expr = ComparisonExpr(("nested", "score"), "==", 99)
        self.assertTrue(evaluate_expr(expr, record))

    def test_missing_field_distinct_from_present_none(self) -> None:
        eq_null = ComparisonExpr(("deleted_at",), "==", None)
        ne_null = ComparisonExpr(("deleted_at",), "!=", None)

        self.assertFalse(evaluate_expr(eq_null, {}))
        self.assertTrue(evaluate_expr(ne_null, {}))

        self.assertTrue(evaluate_expr(eq_null, {"deleted_at": None}))
        self.assertFalse(evaluate_expr(ne_null, {"deleted_at": None}))


class TestStrictEquality(unittest.TestCase):
    def test_bool_never_equals_int_or_float(self) -> None:
        cases = [
            (True, 1),
            (False, 0),
            (True, 1.0),
            (False, 0.0),
            (1, True),
            (0, False),
            (1.0, True),
            (0.0, False),
        ]

        for field_val, rhs in cases:
            with self.subTest(field_val=field_val, rhs=rhs):
                self.assertFalse(evaluate_expr(ComparisonExpr(("v",), "==", rhs), {"v": field_val}))
                self.assertTrue(evaluate_expr(ComparisonExpr(("v",), "!=", rhs), {"v": field_val}))

    def test_bool_equals_same_bool(self) -> None:
        self.assertTrue(evaluate_expr(ComparisonExpr(("flag",), "==", True), {"flag": True}))
        self.assertTrue(evaluate_expr(ComparisonExpr(("flag",), "==", False), {"flag": False}))
        self.assertFalse(evaluate_expr(ComparisonExpr(("flag",), "==", False), {"flag": True}))
        self.assertTrue(evaluate_expr(ComparisonExpr(("flag",), "!=", False), {"flag": True}))

    def test_int_and_float_numeric_equality(self) -> None:
        self.assertTrue(evaluate_expr(ComparisonExpr(("n",), "==", 1.0), {"n": 1}))
        self.assertTrue(evaluate_expr(ComparisonExpr(("n",), "==", 1), {"n": 1.0}))
        self.assertTrue(evaluate_expr(ComparisonExpr(("n",), "==", -0.0), {"n": 0}))
        self.assertFalse(evaluate_expr(ComparisonExpr(("n",), "!=", 1.0), {"n": 1}))
        self.assertFalse(evaluate_expr(ComparisonExpr(("n",), "==", 1.5), {"n": 1}))

    def test_missing_field_equality_semantics(self) -> None:
        for rhs in ("x", 0, 1.0, True, False, None):
            with self.subTest(rhs=rhs):
                self.assertFalse(evaluate_expr(ComparisonExpr(("missing",), "==", rhs), {}))
                self.assertTrue(evaluate_expr(ComparisonExpr(("missing",), "!=", rhs), {}))

    def test_present_none_equality_semantics(self) -> None:
        record = {"x": None}
        self.assertTrue(evaluate_expr(ComparisonExpr(("x",), "==", None), record))
        self.assertFalse(evaluate_expr(ComparisonExpr(("x",), "!=", None), record))
        self.assertFalse(evaluate_expr(ComparisonExpr(("x",), "==", False), record))
        self.assertFalse(evaluate_expr(ComparisonExpr(("x",), "==", 0), record))
        self.assertFalse(evaluate_expr(ComparisonExpr(("x",), "==", ""), record))


class TestOrderingComparisons(unittest.TestCase):
    def test_numeric_ordering(self) -> None:
        record = {"n": 10}
        self.assertTrue(evaluate_expr(ComparisonExpr(("n",), "<", 11), record))
        self.assertFalse(evaluate_expr(ComparisonExpr(("n",), "<", 10), record))
        self.assertTrue(evaluate_expr(ComparisonExpr(("n",), "<=", 10.0), record))
        self.assertTrue(evaluate_expr(ComparisonExpr(("n",), ">", 9.5), record))
        self.assertFalse(evaluate_expr(ComparisonExpr(("n",), ">", 10), record))
        self.assertTrue(evaluate_expr(ComparisonExpr(("n",), ">=", 10.0), record))

    def test_string_ordering(self) -> None:
        record = {"name": "beta"}
        self.assertTrue(evaluate_expr(ComparisonExpr(("name",), "<", "gamma"), record))
        self.assertTrue(evaluate_expr(ComparisonExpr(("name",), "<=", "beta"), record))
        self.assertTrue(evaluate_expr(ComparisonExpr(("name",), ">", "alpha"), record))
        self.assertTrue(evaluate_expr(ComparisonExpr(("name",), ">=", "beta"), record))
        self.assertFalse(evaluate_expr(ComparisonExpr(("name",), "<", "alpha"), record))

    def test_missing_field_ordering_returns_false(self) -> None:
        for op in ("<", "<=", ">", ">="):
            for rhs in (10, "a", True, None):
                with self.subTest(op=op, rhs=rhs):
                    expr = ComparisonExpr(("missing",), op, rhs)
                    self.assertFalse(evaluate_expr(expr, {}))

    def test_invalid_ordering_types_raise_evaluation_error(self) -> None:
        invalid_pairs: list[tuple[Any, Any]] = [
            (True, 1),
            (1, True),
            (True, False),
            (None, 0),
            (0, None),
            (None, None),
            ("10", 10),
            (10, "10"),
            ([1, 2], 1),
            ({"a": 1}, "a"),
        ]

        for field_val, rhs in invalid_pairs:
            for op in ("<", "<=", ">", ">="):
                with self.subTest(field_val=field_val, op=op, rhs=rhs):
                    expr = ComparisonExpr(("v",), op, rhs)
                    with self.assertRaises(FilterEvaluationError):
                        evaluate_expr(expr, {"v": field_val})


class TestMembership(unittest.TestCase):
    def test_in_empty_list(self) -> None:
        expr = ComparisonExpr(("role",), "in", ())
        self.assertFalse(evaluate_expr(expr, {"role": "admin"}))

    def test_in_strict_equality(self) -> None:
        self.assertTrue(evaluate_expr(ComparisonExpr(("n",), "in", (1.0, 2.0)), {"n": 1}))
        self.assertFalse(evaluate_expr(ComparisonExpr(("n",), "in", (True, False)), {"n": 1}))
        self.assertFalse(evaluate_expr(ComparisonExpr(("flag",), "in", (1, 0, 1.0)), {"flag": True}))
        self.assertTrue(evaluate_expr(ComparisonExpr(("flag",), "in", (1, True)), {"flag": True}))
        self.assertTrue(evaluate_expr(ComparisonExpr(("v",), "in", ("a", None)), {"v": None}))
        self.assertFalse(evaluate_expr(ComparisonExpr(("v",), "in", (0, False)), {"v": None}))

    def test_in_missing_field_returns_false(self) -> None:
        expr = ComparisonExpr(("missing",), "in", (None, 1, "x"))
        self.assertFalse(evaluate_expr(expr, {}))


class TestContainment(unittest.TestCase):
    def test_contains_on_string(self) -> None:
        record = {"title": "hello world"}
        self.assertTrue(evaluate_expr(ComparisonExpr(("title",), "contains", "world"), record))
        self.assertTrue(evaluate_expr(ComparisonExpr(("title",), "contains", ""), record))
        self.assertFalse(evaluate_expr(ComparisonExpr(("title",), "contains", "WORLD"), record))

    def test_contains_on_string_with_non_str_rhs_raises(self) -> None:
        record = {"title": "123"}
        for rhs in (1, 1.0, True, None):
            with self.subTest(rhs=rhs):
                expr = ComparisonExpr(("title",), "contains", rhs)
                with self.assertRaises(FilterEvaluationError):
                    evaluate_expr(expr, record)

    def test_contains_on_list_and_tuple_with_strict_equality(self) -> None:
        for container_type in (list, tuple):
            with self.subTest(container_type=container_type.__name__):
                record = {"tags": container_type([1, "ops", None])}
                self.assertTrue(evaluate_expr(ComparisonExpr(("tags",), "contains", 1.0), record))
                self.assertTrue(evaluate_expr(ComparisonExpr(("tags",), "contains", "ops"), record))
                self.assertTrue(evaluate_expr(ComparisonExpr(("tags",), "contains", None), record))
                self.assertFalse(evaluate_expr(ComparisonExpr(("tags",), "contains", True), record))

                bool_record = {"flags": container_type([True])}
                self.assertFalse(evaluate_expr(ComparisonExpr(("flags",), "contains", 1), bool_record))
                self.assertTrue(evaluate_expr(ComparisonExpr(("flags",), "contains", True), bool_record))

    def test_contains_on_missing_field_returns_false(self) -> None:
        self.assertFalse(evaluate_expr(ComparisonExpr(("missing",), "contains", "a"), {}))
        self.assertFalse(evaluate_expr(ComparisonExpr(("missing",), "contains", 1), {}))

    def test_contains_on_unsupported_field_types_raises(self) -> None:
        for invalid_value in (42, 3.14, True, None, {"a": 1}, {"a", "b"}):
            with self.subTest(invalid_value=invalid_value):
                expr = ComparisonExpr(("v",), "contains", "a")
                with self.assertRaises(FilterEvaluationError):
                    evaluate_expr(expr, {"v": invalid_value})


class TestBooleanLogicAndShortCircuit(unittest.TestCase):
    def test_not_expression(self) -> None:
        base = ComparisonExpr(("active",), "==", True)
        self.assertFalse(evaluate_expr(NotExpr(base), {"active": True}))
        self.assertTrue(evaluate_expr(NotExpr(base), {"active": False}))
        self.assertTrue(evaluate_expr(NotExpr(NotExpr(base)), {"active": True}))

    def test_and_short_circuits_right_error(self) -> None:
        left_false = ComparisonExpr(("kind",), "==", "number")
        right_error = ComparisonExpr(("val",), ">", 5)
        expr = AndExpr(left_false, right_error)

        self.assertFalse(evaluate_expr(expr, {"kind": "text", "val": "not-a-number"}))

        with self.assertRaises(FilterEvaluationError):
            evaluate_expr(expr, {"kind": "number", "val": "not-a-number"})

    def test_or_short_circuits_right_error(self) -> None:
        left_true = ComparisonExpr(("bypass",), "==", True)
        right_error = ComparisonExpr(("val",), ">", 5)
        expr = OrExpr(left_true, right_error)

        self.assertTrue(evaluate_expr(expr, {"bypass": True, "val": None}))

        with self.assertRaises(FilterEvaluationError):
            evaluate_expr(expr, {"bypass": False, "val": None})

    def test_nested_boolean_combinations(self) -> None:
        expr = OrExpr(
            AndExpr(
                ComparisonExpr(("role",), "==", "admin"),
                NotExpr(ComparisonExpr(("suspended",), "==", True)),
            ),
            ComparisonExpr(("score",), ">=", 100),
        )

        self.assertTrue(evaluate_expr(expr, {"role": "admin", "suspended": False, "score": 0}))
        self.assertFalse(evaluate_expr(expr, {"role": "admin", "suspended": True, "score": 50}))
        self.assertTrue(evaluate_expr(expr, {"role": "user", "suspended": True, "score": 100}))


if __name__ == "__main__":
    unittest.main()
