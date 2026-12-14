import unittest
from collections import UserDict, defaultdict
from types import MappingProxyType

from filter_dsl import FilterEvaluationError, evaluate


class FieldResolutionTests(unittest.TestCase):
    def test_follow_keys_through_different_mapping_types(self) -> None:
        record = UserDict({"user": MappingProxyType({"profile": {"age": 21}})})

        self.assertTrue(evaluate("user.profile.age >= 18", record))
        self.assertFalse(evaluate("User.profile.age >= 18", record))
        self.assertFalse(evaluate("user.profile.age == 21", {"user.profile.age": 21}))

    def test_treat_unreachable_fields_as_missing(self) -> None:
        for record in ({}, {"a": {}}, {"a": None}, {"a": 1}, {"a": [{"b": 2}]}):
            with self.subTest(record=record):
                self.assertFalse(evaluate("a.b == null", record))
                self.assertTrue(evaluate("a.b != null", record))
                self.assertTrue(evaluate("a.b != 2", record))
                self.assertFalse(evaluate("a.b in [null, 2]", record))
                self.assertFalse(evaluate("a.b contains null", record))
                self.assertFalse(evaluate("a.b < true", record))

    def test_distinguish_present_null_from_missing_key(self) -> None:
        record = defaultdict(int, {"x": None})

        self.assertTrue(evaluate("x == null", record))
        self.assertFalse(evaluate("x != null", record))
        self.assertTrue(evaluate("x in [null]", record))
        self.assertFalse(evaluate("y == 0", record))
        self.assertNotIn("y", record)


class EqualityTests(unittest.TestCase):
    def test_keep_booleans_separate_from_numbers_in_all_operators(self) -> None:
        for value, literal in (
            (True, "1"), (True, "1.0"), (False, "0"), (False, "0.0"),
            (1, "true"), (1.0, "true"), (0, "false"), (0.0, "false"),
        ):
            with self.subTest(value=value, literal=literal):
                self.assertFalse(evaluate(f"x == {literal}", {"x": value}))
                self.assertTrue(evaluate(f"x != {literal}", {"x": value}))
                self.assertFalse(evaluate(f"x in [null, {literal}]", {"x": value}))
                self.assertFalse(evaluate(f"x contains {literal}", {"x": [value]}))

    def test_compare_numbers_without_coercing_strings(self) -> None:
        self.assertTrue(evaluate("x == 1.0", {"x": 1}))
        self.assertFalse(evaluate("x != 1", {"x": 1.0}))
        self.assertFalse(evaluate("x == 1", {"x": "1"}))
        self.assertFalse(evaluate("x == 9007199254740993", {"x": 9007199254740992}))

    def test_find_scalars_in_mixed_lists(self) -> None:
        for value in (False, 2, None, "abc"):
            with self.subTest(value=value):
                self.assertTrue(evaluate("x in [false, 2.0, null, 'abc']", {"x": value}))
                self.assertFalse(evaluate("x in []", {"x": value}))


class OrderingTests(unittest.TestCase):
    def test_compare_numbers_and_strings(self) -> None:
        for value, literal in ((2, "2.0"), (1.5, "1.5"), ("a", "'a'")):
            with self.subTest(value=value):
                self.assertTrue(evaluate(f"x <= {literal}", {"x": value}))
                self.assertTrue(evaluate(f"x >= {literal}", {"x": value}))
                self.assertFalse(evaluate(f"x < {literal}", {"x": value}))
                self.assertFalse(evaluate(f"x > {literal}", {"x": value}))

        self.assertTrue(evaluate("x > -1.5", {"x": -1}))
        self.assertTrue(evaluate("x < '2'", {"x": "10"}))

    def test_reject_invalid_operand_pairs(self) -> None:
        for value, literal in (
            (True, "1"), (1, "false"), (False, "true"), (None, "1"),
            (1, "null"), ("2", "1"), (2, "'1'"), ([], "0"), ({}, "0"),
        ):
            for op in ("<", "<=", ">", ">="):
                with self.subTest(value=value, op=op, literal=literal):
                    with self.assertRaises(FilterEvaluationError) as error:
                        evaluate(f"x {op} {literal}", {"x": value})

                    self.assertTrue(str(error.exception).strip())


class ContainmentTests(unittest.TestCase):
    def test_find_case_sensitive_substrings(self) -> None:
        self.assertTrue(evaluate("x contains 'bc'", {"x": "abcd"}))
        self.assertTrue(evaluate("x contains ''", {"x": "abcd"}))
        self.assertFalse(evaluate("x contains 'BC'", {"x": "abcd"}))

    def test_match_whole_elements_in_lists_and_tuples(self) -> None:
        for values in (["abc", 1, None], ("abc", 1, None)):
            with self.subTest(values=values):
                self.assertTrue(evaluate("x contains 1.0", {"x": values}))
                self.assertTrue(evaluate("x contains null", {"x": values}))
                self.assertFalse(evaluate("x contains true", {"x": values}))
                self.assertFalse(evaluate("x contains 'bc'", {"x": values}))

    def test_reject_invalid_containment(self) -> None:
        for value in (1, True, None, {"a": 1}):
            with self.subTest(value=value), self.assertRaises(FilterEvaluationError):
                evaluate("x contains 'a'", {"x": value})

        for literal in ("1", "1.5", "false", "null"):
            with self.subTest(literal=literal), self.assertRaises(FilterEvaluationError):
                evaluate(f"x contains {literal}", {"x": "text"})


class ShortCircuitTests(unittest.TestCase):
    def test_stop_at_first_decisive_operand(self) -> None:
        record = {"x": 1, "bad": None}

        self.assertFalse(evaluate("x == 1 AND x == 2 AND bad > 0", record))
        self.assertTrue(evaluate("x == 2 OR x == 1 OR bad contains 0", record))

    def test_raise_errors_from_reached_operands(self) -> None:
        for expression in (
            "x == 1 AND bad > 0",
            "x == 2 OR bad contains 0",
            "bad > 0 AND x == 2",
            "bad contains 0 OR x == 1",
        ):
            with self.subTest(expression=expression), self.assertRaises(FilterEvaluationError):
                evaluate(expression, {"x": 1, "bad": None})
