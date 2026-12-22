import itertools
import unittest
from collections import ChainMap
from collections.abc import Callable
from types import MappingProxyType
from typing import Any

from filter_dsl import FilterError, FilterEvaluationError, evaluate_filter


class EvaluationTestCase(unittest.TestCase):
    def assert_results(self, cases: list[tuple[str, Any, bool]]) -> None:
        """Check each (expression, value of field `x`, expected result)."""
        for expression, field_value, expected_result in cases:
            with self.subTest(expression=expression, field_value=field_value):
                self.assertIs(evaluate_filter(expression, {"x": field_value}), expected_result)

    def assert_evaluation_errors(self, cases: list[tuple[str, Any]]) -> None:
        """Check that each (expression, value of field `x`) is rejected."""
        for expression, field_value in cases:
            with self.subTest(expression=expression, field_value=field_value):
                with self.assertRaises(FilterEvaluationError) as raised:
                    evaluate_filter(expression, {"x": field_value})

                self.assertIsInstance(raised.exception, FilterError)
                self.assertTrue(raised.exception.message)


class FieldResolutionTests(unittest.TestCase):
    def test_nested_mappings_of_any_type(self) -> None:
        record = MappingProxyType({"user": ChainMap({"profile": {"age": 30}})})

        self.assertTrue(evaluate_filter("user.profile.age == 30", record))

    def test_field_names_are_case_sensitive(self) -> None:
        self.assertFalse(evaluate_filter("Name == 1", {"name": 1}))

    def test_absent_steps_and_non_mapping_intermediates_are_missing(self) -> None:
        records: list[dict[str, Any]] = [
            {},
            {"user": {}},
            {"user": None},
            {"user": 5},
            {"user": "age"},
            {"user": ["age"]},
        ]

        for record in records:
            with self.subTest(record=record):
                self.assertFalse(evaluate_filter("user.age == null", record))
                self.assertTrue(evaluate_filter("user.age != null", record))

    def test_missing_field_result_for_every_operator(self) -> None:
        cases = [
            ("x == 1", False),
            ("x == null", False),
            ("x != 1", True),
            ("x != null", True),
            ("x < 1", False),
            ("x <= 1", False),
            ("x > 1", False),
            ("x >= null", False),
            ("x in [null]", False),
            ("x contains 1", False),
        ]

        for expression, expected_result in cases:
            with self.subTest(expression=expression):
                self.assertIs(evaluate_filter(expression, {}), expected_result)


class EqualityTests(EvaluationTestCase):
    def test_present_none(self) -> None:
        self.assert_results(
            [("x == null", None, True), ("x != null", None, False), ("x == 0", None, False), ("x == null", 0, False)]
        )

    def test_booleans_never_equal_numbers(self) -> None:
        self.assert_results(
            [
                ("x == 1", True, False),
                ("x == 1.0", True, False),
                ("x == 0", False, False),
                ("x == true", 1, False),
                ("x == false", 0.0, False),
                ("x != 1", True, True),
                ("x == true", True, True),
                ("x == true", False, False),
            ]
        )

    def test_integers_equal_floats(self) -> None:
        self.assert_results([("x == 1.0", 1, True), ("x == 1", 1.0, True), ("x != 1", 1.0, False)])

    def test_different_types_are_unequal(self) -> None:
        self.assert_results([("x == 1", "1", False), ("x != '1'", 1, True), ("x == 1", [1], False)])


class OrderingTests(EvaluationTestCase):
    def test_numbers(self) -> None:
        self.assert_results(
            [
                ("x < 2", 1, True),
                ("x < 2", 2, False),
                ("x <= 2", 2.0, True),
                ("x <= 2", 2.5, False),
                ("x > 1.5", 2, True),
                ("x > 2", 2, False),
                ("x >= -1", -1, True),
                ("x >= -1", -2, False),
            ]
        )

    def test_strings(self) -> None:
        self.assert_results([("x < 'b'", "a", True), ("x >= 'b'", "a", False), ("x <= 'a'", "a", True)])

    def test_unsupported_types(self) -> None:
        self.assert_evaluation_errors(
            [
                ("x < 1", None),
                ("x < null", 1),
                ("x <= null", None),
                ("x > 0", True),
                ("x > false", 1),
                ("x >= false", True),
                ("x < 1", "0"),
                ("x < '1'", 0),
                ("x < 1", [0]),
                ("x < 1", {"y": 0}),
            ]
        )


class MembershipTests(EvaluationTestCase):
    def test_strict_equality_against_each_literal(self) -> None:
        self.assert_results(
            [
                ("x in [1, 'a', null]", "a", True),
                ("x in [1, 'a', null]", None, True),
                ("x in [1, 'a', null]", 2, False),
                ("x in [1.0]", 1, True),
                ("x in [1, 0]", True, False),
                ("x in [true]", 1, False),
                ("x in [0, true]", True, True),
                ("x in []", 1, False),
                ("x in [1]", [1], False),
            ]
        )


class ContainmentTests(EvaluationTestCase):
    def test_substrings(self) -> None:
        self.assert_results(
            [("x contains 'ell'", "hello", True), ("x contains 'z'", "hello", False), ("x contains ''", "", True)]
        )

    def test_sequence_elements_use_strict_equality(self) -> None:
        self.assert_results(
            [
                ("x contains 2", [1, 2], True),
                ("x contains 2.0", (1, 2), True),
                ("x contains 1", [True], False),
                ("x contains false", (0,), False),
                ("x contains null", [None], True),
                ("x contains null", [], False),
                ("x contains 'a'", ["abc"], False),
            ]
        )

    def test_unsupported_types(self) -> None:
        self.assert_evaluation_errors(
            [
                ("x contains 1", "123"),
                ("x contains null", "abc"),
                ("x contains 1", 1),
                ("x contains true", True),
                ("x contains null", None),
                ("x contains 'y'", {"y": 1}),
                ("x contains 1", {1}),
            ]
        )


class BooleanLogicTests(unittest.TestCase):
    def test_precedence_and_grouping_match_python(self) -> None:
        # Python has the same precedence, so each lambda mirrors its template.
        reference_functions: dict[str, Callable[[bool, bool, bool], bool]] = {
            "{a} or {b} and {c}": lambda a, b, c: a or b and c,
            "{a} and {b} or {c}": lambda a, b, c: a and b or c,
            "({a} or {b}) and {c}": lambda a, b, c: (a or b) and c,
            "{a} and ({b} or {c})": lambda a, b, c: a and (b or c),
            "not {a} and {b} or {c}": lambda a, b, c: not a and b or c,
            "not {a} or {b} and not {c}": lambda a, b, c: not a or b and not c,
            "not ({a} and {b}) or {c}": lambda a, b, c: not (a and b) or c,
            "not ({a} or not ({b} and {c}))": lambda a, b, c: not (a or not (b and c)),
            "not not {a} and not not not {b}": lambda a, b, c: not not a and not not not b,
            "{a} and {b} and {c}": lambda a, b, c: a and b and c,
            "{a} or {b} or {c}": lambda a, b, c: a or b or c,
            "(({a})) and not (({b} or ({c})))": lambda a, b, c: ((a)) and not ((b or (c))),
        }

        for template, (a, b, c) in itertools.product(
            reference_functions, itertools.product([True, False], repeat=3)
        ):
            with self.subTest(template=template, a=a, b=b, c=c):
                expression = template.format(a="a == true", b="b == true", c="c == true")
                expected_result = reference_functions[template](a, b, c)

                self.assertIs(evaluate_filter(expression, {"a": a, "b": b, "c": c}), expected_result)

    def test_short_circuit_skips_right_operand_errors(self) -> None:
        cases = [
            ("ok == 2 AND bad < 1", False),
            ("ok == 1 OR bad < 1", True),
            ("ok == 2 AND (bad < 1 OR bad > 1)", False),
            ("ok == 2 AND bad < 1 AND bad < 1", False),
            ("ok == 1 OR bad < 1 OR bad < 1", True),
            ("ok == 1 OR bad < 1 AND bad < 1", True),
            ("ok == 2 AND bad < 1 OR ok == 1", True),
            ("NOT (ok == 1 OR bad < 1)", False),
        ]

        for expression, expected_result in cases:
            with self.subTest(expression=expression):
                self.assertIs(evaluate_filter(expression, {"ok": 1, "bad": None}), expected_result)

    def test_evaluated_operand_errors_propagate(self) -> None:
        expressions = [
            "ok == 1 AND bad < 1",
            "ok == 2 OR bad < 1",
            "bad < 1 AND ok == 2",
            "bad < 1 OR ok == 1",
            "NOT bad < 1",
        ]

        for expression in expressions:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_filter(expression, {"ok": 1, "bad": None})

    def test_nesting_depth_is_not_limited_by_the_call_stack(self) -> None:
        depth = 20_000
        nested_expressions = [
            "(" * depth + "x == 1" + ")" * depth,
            "NOT " * depth + "x == 1",
            "NOT (" * depth + "x == 1" + ")" * depth,
            "x == 2 OR (" * depth + "x == 1" + ")" * depth,
            "x == 1 AND " * depth + "x == 1",
        ]

        for expression in nested_expressions:
            with self.subTest(expression_start=expression[:12]):
                self.assertTrue(evaluate_filter(expression, {"x": 1}))


if __name__ == "__main__":
    unittest.main()
