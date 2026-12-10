import unittest
from collections import UserDict, defaultdict
from dataclasses import FrozenInstanceError
from types import MappingProxyType

from p3_filter_dsl import FilterError, FilterEvaluationError, compile_filter, evaluate


class FieldTests(unittest.TestCase):
    def test_resolves_across_mappings_and_preserves_case(self) -> None:
        record = UserDict({"user": MappingProxyType({"age": 20})})
        self.assertTrue(evaluate("user.age >= 18", record))
        self.assertFalse(evaluate("User.age >= 18", record))

    def test_non_mapping_intermediates_are_missing(self) -> None:
        for intermediate in (None, 1, [None], "name"):
            with self.subTest(intermediate=intermediate):
                self.assertTrue(evaluate("user.name != null", {"user": intermediate}))

    def test_missing_is_distinct_from_null(self) -> None:
        missing: dict[str, object] = defaultdict(lambda: None)
        for expression, expected in (
            ("x == null", False),
            ("x != null", True),
            ("x == 1", False),
            ("x != 1", True),
            ("x < true", False),
            ("x IN [null]", False),
            ("x CONTAINS 1", False),
        ):
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, missing), expected)
        self.assertEqual(missing, {})
        self.assertTrue(evaluate("x == null AND x IN [null]", {"x": None}))
        self.assertFalse(evaluate("x != null", {"x": None}))


class ComparisonTests(unittest.TestCase):
    def test_strict_equality_and_inequality(self) -> None:
        for left, literal, equal in (
            (True, "1", False),
            (False, "0", False),
            (True, "1.0", False),
            (1.0, "true", False),
            (0, "false", False),
            (1, "1.0", True),
            (1.0, "1", True),
            (True, "true", True),
            (False, "false", True),
            ("1", "1", False),
            (["1"], "'1'", False),
            ({"x": 1}, "null", False),
            (None, "null", True),
        ):
            with self.subTest(left=left, literal=literal):
                self.assertIs(evaluate("x == " + literal, {"x": left}), equal)
                self.assertIs(evaluate("x != " + literal, {"x": left}), not equal)

    def test_numeric_and_string_ordering(self) -> None:
        self.assertTrue(evaluate("x < 2.1 AND x <= -2.0", {"x": -2}))
        self.assertTrue(evaluate("x > -3 AND x >= 1", {"x": 1.0}))
        self.assertTrue(evaluate("x > 'aa' AND x <= 'b'", {"x": "b"}))
        self.assertFalse(evaluate("x < 'AA'", {"x": "aa"}))

    def test_incompatible_ordering_raises_evaluation_error(self) -> None:
        for left, literal in (
            (True, "1"), (1, "false"), (None, "1"), (1, "null"),
            ("1", "2"), (1, "'2'"), ([], "1"), ({}, "'a'"),
        ):
            with self.subTest(left=left, literal=literal):
                with self.assertRaises(FilterEvaluationError) as caught:
                    evaluate("x <= " + literal, {"x": left})
                self.assertIsInstance(caught.exception, FilterError)
                self.assertTrue(caught.exception.message)

    def test_membership_uses_strict_equality(self) -> None:
        self.assertTrue(evaluate("x IN [false, 1.0, 'x']", {"x": 1}))
        self.assertTrue(evaluate("x IN [false, 1.0, 'x']", {"x": False}))
        self.assertFalse(evaluate("x IN [1, 0, 1.0]", {"x": True}))
        self.assertFalse(evaluate("x IN [true, false]", {"x": 0}))

    def test_string_containment(self) -> None:
        self.assertTrue(evaluate("x CONTAINS 'na'", {"x": "banana"}))
        self.assertTrue(evaluate("x CONTAINS ''", {"x": ""}))
        self.assertFalse(evaluate("x CONTAINS 'NA'", {"x": "banana"}))

    def test_sequence_containment_uses_strict_equality(self) -> None:
        for sequence in ([True, None, 2], (True, None, 2)):
            with self.subTest(sequence=sequence):
                self.assertTrue(evaluate("x CONTAINS true AND x CONTAINS null", {"x": sequence}))
                self.assertTrue(evaluate("x CONTAINS 2.0", {"x": sequence}))
                self.assertFalse(evaluate("x CONTAINS 1", {"x": sequence}))

    def test_incompatible_containment_raises_evaluation_error(self) -> None:
        for left, literal in (("123", "1"), ("abc", "null"), (1, "1"),
                              (True, "true"), (None, "null"), ({}, "'x'")):
            with self.subTest(left=left, literal=literal):
                with self.assertRaises(FilterEvaluationError):
                    evaluate("x CONTAINS " + literal, {"x": left})


class BooleanTests(unittest.TestCase):
    def test_short_circuits_and_or_in_branches_and_chains(self) -> None:
        record = {"x": 1, "bad": None}
        self.assertFalse(evaluate("x == 0 AND bad > 0 AND bad CONTAINS 'x'", record))
        self.assertTrue(evaluate("x == 1 OR bad > 0 OR bad CONTAINS 'x'", record))
        self.assertTrue(evaluate("NOT (x == 0 AND bad > 0) OR bad > 0", record))

    def test_required_operands_are_evaluated_left_to_right(self) -> None:
        record = {"x": 1, "bad": None}
        for expression in (
            "x == 1 AND bad > 0",
            "x == 0 OR bad > 0",
            "bad > 0 OR x == 1",
            "bad > 0 AND x == 0",
        ):
            with self.subTest(expression=expression):
                with self.assertRaises(FilterEvaluationError):
                    evaluate(expression, record)


class CompiledFilterTests(unittest.TestCase):
    def test_reuse_and_filter_a_generator_preserving_identity_and_order(self) -> None:
        compiled = compile_filter("user.age >= 18")
        first = {"user": {"age": 20}}
        second = {"user": {"age": 17}}
        third = {"user": {"age": 18}}
        self.assertTrue(compiled.matches(first))
        self.assertFalse(compiled.matches(second))
        selected = compiled.filter(record for record in (first, second, third, first))
        self.assertEqual(selected, [first, third, first])
        self.assertIs(selected[0], first)
        self.assertIs(selected[1], third)
        self.assertEqual(compiled.filter(iter(())), [])

    def test_compiled_filter_is_immutable(self) -> None:
        compiled = compile_filter("x IN [1, 2] AND NOT y == null")
        with self.assertRaises(FrozenInstanceError):
            setattr(compiled, "_expression", None)
        self.assertTrue(compiled.matches({"x": 2}))
