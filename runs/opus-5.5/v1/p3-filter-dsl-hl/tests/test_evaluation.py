"""Evaluation semantics of the filter DSL."""

import types
import unittest
from collections import OrderedDict

from filter_dsl import FilterError, FilterEvaluationError, evaluate


class TestFieldResolution(unittest.TestCase):
    def test_resolves_nested_mappings(self) -> None:
        record = {"a": {"b": {"c": 1}}, "user": {"name": "ann"}}

        self.assertTrue(evaluate("a.b.c == 1", record))
        self.assertTrue(evaluate('user.name == "ann"', record))
        self.assertFalse(evaluate("a.b.c == 2", record))

    def test_accepts_any_mapping_type(self) -> None:
        record = types.MappingProxyType({"a": OrderedDict({"b": types.MappingProxyType({"c": 1})})})

        self.assertTrue(evaluate("a.b.c == 1", record))

    def test_non_mapping_intermediate_makes_the_field_missing(self) -> None:
        intermediates = [5, "text", [1, 2], ("b",), None, True]
        cases = [
            ("a.b == 1", False),
            ("a.b != 1", True),
            ("a.b == null", False),
            ("a.b != null", True),
            ("a.b > 1", False),
            ('a.b <= "z"', False),
            ("a.b in [1, null]", False),
            ('a.b contains "b"', False),
        ]

        for intermediate in intermediates:
            for expression, expected in cases:
                with self.subTest(intermediate=intermediate, expression=expression):
                    self.assertIs(evaluate(expression, {"a": intermediate}), expected)

    def test_missing_key_at_any_depth_makes_the_field_missing(self) -> None:
        records = [{}, {"a": {}}, {"a": {"b": {}}}, {"x": {"b": {"c": 1}}}]

        for record in records:
            with self.subTest(record=record):
                self.assertFalse(evaluate("a.b.c == 1", record))
                self.assertTrue(evaluate("a.b.c != 1", record))

    def test_list_intermediate_is_not_indexed(self) -> None:
        self.assertFalse(evaluate("a.b == 1", {"a": [{"b": 1}]}))


class TestMissingVersusNull(unittest.TestCase):
    def test_equality(self) -> None:
        cases = [
            ("x == null", {"x": None}, True),
            ("x != null", {"x": None}, False),
            ("x == null", {}, False),
            ("x != null", {}, True),
            ("x == 1", {}, False),
            ("x != 1", {}, True),
            ('x == ""', {}, False),
            ("x == false", {}, False),
            ("x != false", {}, True),
            ("x == 1", {"x": None}, False),
            ("x != 1", {"x": None}, True),
            ("x == false", {"x": None}, False),
            ("x == null", {"x": 0}, False),
            ("x == null", {"x": False}, False),
            ('x == null', {"x": ""}, False),
            ("x != null", {"x": 0}, True),
        ]

        for expression, record, expected in cases:
            with self.subTest(expression=expression, record=record):
                self.assertIs(evaluate(expression, record), expected)

    def test_not_of_missing_field(self) -> None:
        self.assertTrue(evaluate("NOT x == null", {}))
        self.assertFalse(evaluate("NOT x == null", {"x": None}))
        self.assertFalse(evaluate("NOT x != 1", {}))

    def test_membership(self) -> None:
        self.assertTrue(evaluate("x in [null]", {"x": None}))
        self.assertFalse(evaluate("x in [null]", {}))
        self.assertFalse(evaluate("x in [1, null]", {"y": None}))

    def test_ordering_is_false_when_missing_but_errors_on_null(self) -> None:
        operators = ["<", "<=", ">", ">="]

        for operator in operators:
            expression = f"x {operator} 1"
            with self.subTest(expression=expression):
                self.assertFalse(evaluate(expression, {}))

                with self.assertRaises(FilterEvaluationError):
                    evaluate(expression, {"x": None})

    def test_contains_is_false_when_missing_but_errors_on_null(self) -> None:
        self.assertFalse(evaluate('x contains "a"', {}))

        with self.assertRaises(FilterEvaluationError):
            evaluate('x contains "a"', {"x": None})


class TestStrictEquality(unittest.TestCase):
    def test_booleans_never_equal_numbers(self) -> None:
        cases = [
            ("x == 1", True, False),
            ("x == 0", False, False),
            ("x == 1.0", True, False),
            ("x == 0.0", False, False),
            ("x == true", 1, False),
            ("x == false", 0, False),
            ("x == true", 1.0, False),
            ("x == false", 0.0, False),
            ("x != 1", True, True),
            ("x != 0", False, True),
            ("x != 1.0", True, True),
            ("x != true", 1, True),
            ("x != false", 0, True),
        ]

        for expression, value, expected in cases:
            with self.subTest(expression=expression, value=value):
                self.assertIs(evaluate(expression, {"x": value}), expected)

    def test_booleans_equal_booleans(self) -> None:
        cases = [
            ("x == true", True, True),
            ("x == false", False, True),
            ("x == true", False, False),
            ("x == false", True, False),
            ("x != true", False, True),
            ("x != false", False, False),
        ]

        for expression, value, expected in cases:
            with self.subTest(expression=expression, value=value):
                self.assertIs(evaluate(expression, {"x": value}), expected)

    def test_int_and_float_compare_numerically(self) -> None:
        cases = [
            ("x == 1.0", 1, True),
            ("x == 1", 1.0, True),
            ("x != 1.0", 1, False),
            ("x == 0", 0.0, True),
            ("x == 2.5", 2, False),
        ]

        for expression, value, expected in cases:
            with self.subTest(expression=expression, value=value):
                self.assertIs(evaluate(expression, {"x": value}), expected)

    def test_different_types_are_unequal_without_error(self) -> None:
        cases = [
            ("x == 1", "1"),
            ('x == "1"', 1),
            ('x == "true"', True),
            ("x == 1", [1]),
            ("x == 1", {"a": 1}),
            ('x == ""', None),
        ]

        for expression, value in cases:
            with self.subTest(expression=expression, value=value):
                self.assertFalse(evaluate(expression, {"x": value}))
                self.assertTrue(evaluate(expression.replace("==", "!="), {"x": value}))

    def test_strings_compare_exactly(self) -> None:
        self.assertTrue(evaluate('x == "abc"', {"x": "abc"}))
        self.assertFalse(evaluate('x == "abc"', {"x": "ABC"}))
        self.assertFalse(evaluate('x == "abc"', {"x": "abc "}))


class TestOrdering(unittest.TestCase):
    def test_numeric_ordering(self) -> None:
        cases = [
            ("x > 2", 3, True),
            ("x > 3", 3, False),
            ("x >= 3", 3, True),
            ("x >= 3", 2, False),
            ("x < 2.5", 2, True),
            ("x < 2", 2, False),
            ("x <= 2.5", 2.5, True),
            ("x <= 2.5", 2.6, False),
            ("x < 0", -1, True),
            ("x > -1.5", -1, True),
            ("x >= 1", 1.0, True),
            ("x <= 1.0", 1, True),
        ]

        for expression, value, expected in cases:
            with self.subTest(expression=expression, value=value):
                self.assertIs(evaluate(expression, {"x": value}), expected)

    def test_string_ordering(self) -> None:
        cases = [
            ('x < "banana"', "apple", True),
            ('x > "a"', "b", True),
            ('x <= "a"', "a", True),
            ('x >= "abd"', "abc", False),
            ('x < "a"', "B", True),
            ('x > ""', "a", True),
            ('x < "ab"', "a", True),
        ]

        for expression, value, expected in cases:
            with self.subTest(expression=expression, value=value):
                self.assertIs(evaluate(expression, {"x": value}), expected)

    def test_invalid_operand_types_raise(self) -> None:
        cases = [
            ("x > 1", True),
            ("x <= 0", False),
            ("x < 1.5", True),
            ("x > true", 1),
            ("x >= false", 0.0),
            ("x < true", False),
            ("x > 1", None),
            ("x < null", 1),
            ("x >= null", "a"),
            ("x > 1", "a"),
            ('x > "a"', 1),
            ('x <= "1"', 1.0),
            ("x > 1", [1]),
            ("x > 1", (1,)),
            ("x > 1", {"a": 1}),
            ('x < "a"', ["a"]),
        ]

        for expression, value in cases:
            with self.subTest(expression=expression, value=value):
                with self.assertRaises(FilterEvaluationError) as context:
                    evaluate(expression, {"x": value})

                error = context.exception
                self.assertIsInstance(error, FilterError)
                self.assertIsInstance(error.message, str)
                self.assertTrue(error.message)
                self.assertEqual(str(error), error.message)


class TestMembership(unittest.TestCase):
    def test_uses_strict_equality(self) -> None:
        cases = [
            ("x in [1, 2]", 1, True),
            ("x in [1, 2]", 3, False),
            ("x in [1]", True, False),
            ("x in [1.0]", True, False),
            ("x in [0]", False, False),
            ("x in [true]", 1, False),
            ("x in [false]", 0, False),
            ("x in [true]", True, True),
            ("x in [false]", False, True),
            ("x in [1.0]", 1, True),
            ("x in [1]", 1.0, True),
            ('x in ["a", "b"]', "a", True),
            ('x in ["1"]', 1, False),
            ("x in [1]", "1", False),
            ("x in [null]", None, True),
            ("x in [null, false]", 0, False),
            ("x in [1, true]", True, True),
            ("x in []", None, False),
            ("x in [1]", [1], False),
        ]

        for expression, value, expected in cases:
            with self.subTest(expression=expression, value=value):
                self.assertIs(evaluate(expression, {"x": value}), expected)


class TestContains(unittest.TestCase):
    def test_substring_match_on_strings(self) -> None:
        cases = [
            ('x contains "lo w"', "hello world", True),
            ('x contains "hello"', "hello world", True),
            ('x contains "xyz"', "hello world", False),
            ('x contains "HELLO"', "hello world", False),
            ('x contains ""', "hello", True),
            ('x contains ""', "", True),
            ('x contains "a"', "", False),
        ]

        for expression, value, expected in cases:
            with self.subTest(expression=expression, value=value):
                self.assertIs(evaluate(expression, {"x": value}), expected)

    def test_string_field_requires_string_literal(self) -> None:
        literals = ["1", "1.5", "true", "false", "null"]

        for literal in literals:
            expression = f"x contains {literal}"
            with self.subTest(expression=expression):
                with self.assertRaises(FilterEvaluationError):
                    evaluate(expression, {"x": "1 1.5 true false null"})

    def test_element_match_on_lists_and_tuples(self) -> None:
        cases = [
            ("x contains 2", [1, 2, 3], True),
            ("x contains 4", [1, 2, 3], False),
            ("x contains 2", (1, 2), True),
            ("x contains 3", (1, 2), False),
            ('x contains "a"', ["a", "b"], True),
            ('x contains "b"', ["abc"], False),
            ("x contains null", [None], True),
            ("x contains null", [0, False], False),
            ("x contains 1", [], False),
            ("x contains 1", (), False),
            ("x contains 1.0", [1], True),
            ("x contains 1", (1.0,), True),
        ]

        for expression, value, expected in cases:
            with self.subTest(expression=expression, value=value):
                self.assertIs(evaluate(expression, {"x": value}), expected)

    def test_element_match_uses_strict_equality(self) -> None:
        cases = [
            ("x contains true", [1], False),
            ("x contains false", (0,), False),
            ("x contains 1", [True], False),
            ("x contains 0", (False,), False),
            ("x contains 1.0", [True], False),
            ("x contains true", [1, True], True),
            ("x contains false", [0, False], True),
        ]

        for expression, value, expected in cases:
            with self.subTest(expression=expression, value=value):
                self.assertIs(evaluate(expression, {"x": value}), expected)

    def test_invalid_field_types_raise(self) -> None:
        values = [1, 1.5, True, False, None, {"a": 1}]

        for value in values:
            with self.subTest(value=value):
                with self.assertRaises(FilterEvaluationError) as context:
                    evaluate('x contains "a"', {"x": value})

                self.assertEqual(str(context.exception), context.exception.message)


class TestBooleanLogic(unittest.TestCase):
    def test_not_negates(self) -> None:
        self.assertFalse(evaluate("NOT x == 1", {"x": 1}))
        self.assertTrue(evaluate("NOT x == 1", {"x": 2}))

    def test_and_or_truth_tables(self) -> None:
        for left, right in [(0, 0), (0, 1), (1, 0), (1, 1)]:
            record = {"a": left, "b": right}
            with self.subTest(record=record):
                self.assertIs(evaluate("a == 1 AND b == 1", record), bool(left and right))
                self.assertIs(evaluate("a == 1 OR b == 1", record), bool(left or right))

    def test_results_are_bool(self) -> None:
        self.assertIs(type(evaluate("x == 1", {"x": 1})), bool)
        self.assertIs(type(evaluate("x in [1]", {})), bool)
        self.assertIs(type(evaluate('x contains "a"', {"x": "abc"})), bool)


class TestShortCircuit(unittest.TestCase):
    def test_or_skips_right_side_when_left_is_true(self) -> None:
        record = {"x": 1, "flag": True, "name": "abc"}
        cases = [
            "x == 1 OR flag > 1",
            "x == 1 OR name contains 1",
            "x == 1 OR (flag > 1 AND flag < 2)",
            "x == 1 OR flag > 1 OR name contains 1",
        ]

        for expression in cases:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, record))

    def test_or_evaluates_right_side_when_left_is_false(self) -> None:
        record = {"x": 2, "flag": True, "name": "abc"}
        cases = ["x == 1 OR flag > 1", "x == 1 OR name contains 1"]

        for expression in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterEvaluationError):
                    evaluate(expression, record)

    def test_and_skips_right_side_when_left_is_false(self) -> None:
        record = {"x": 2, "flag": True, "name": "abc"}
        cases = [
            "x == 1 AND flag > 1",
            "x == 1 AND name contains 1",
            "missing == 1 AND flag > 1",
            "NOT x == 2 AND flag > 1",
            "x == 1 AND flag > 1 AND name contains 1",
        ]

        for expression in cases:
            with self.subTest(expression=expression):
                self.assertFalse(evaluate(expression, record))

    def test_and_evaluates_right_side_when_left_is_true(self) -> None:
        record = {"x": 1, "flag": True, "name": "abc"}
        cases = ["x == 1 AND flag > 1", "x == 1 AND name contains 1"]

        for expression in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterEvaluationError):
                    evaluate(expression, record)

    def test_left_side_is_always_evaluated(self) -> None:
        record = {"x": 1, "flag": True}

        with self.assertRaises(FilterEvaluationError):
            evaluate("flag > 1 OR x == 1", record)

        with self.assertRaises(FilterEvaluationError):
            evaluate("flag > 1 AND x == 2", record)


if __name__ == "__main__":
    unittest.main()
