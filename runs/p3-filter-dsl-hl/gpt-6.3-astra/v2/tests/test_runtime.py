import unittest
from collections import UserDict, defaultdict
from types import MappingProxyType

from filter_dsl import (
    CompiledFilter,
    FilterError,
    FilterEvaluationError,
    compile_filter,
    evaluate,
)


class FieldResolutionTests(unittest.TestCase):
    def test_resolve_each_key_in_a_mapping(self) -> None:
        profile = MappingProxyType({"age": 21})
        record = UserDict({"user": {"profile": profile}, "user.profile.age": 10})
        self.assertTrue(evaluate("user.profile.age >= 18", record))
        self.assertFalse(evaluate("user.Profile.age >= 18", record))

    def test_missing_fields_never_match_even_null(self) -> None:
        for record in ({}, {"a": {}}, {"a": None}, {"a": [1]}, {"a": "text"}):
            for comparison in (
                "== null", "== 0", "< 1", "<= 0", "> 2", ">= 0",
                "in [null, 1]", "contains null",
            ):
                with self.subTest(record=record, comparison=comparison):
                    self.assertIs(evaluate(f"a.b {comparison}", record), False)

            self.assertTrue(evaluate("a.b != null AND a.b != 0", record))

    def test_missing_key_does_not_trigger_default_factory(self) -> None:
        record: defaultdict[str, int] = defaultdict(int)
        self.assertFalse(evaluate("x == 0", record))
        self.assertEqual(record, {})

    def test_present_null(self) -> None:
        record = {"x": None}
        self.assertTrue(evaluate("x == null", record))
        self.assertFalse(evaluate("x != null", record))
        self.assertTrue(evaluate("x in [1, null]", record))


class EqualityTests(unittest.TestCase):
    def test_all_equality_based_operators_use_strict_comparison(self) -> None:
        for value, literal, expected in (
            (True, "1", False),
            (True, "1.0", False),
            (False, "0", False),
            (0.0, "false", False),
            (1, "true", False),
            (1, "1.0", True),
            (2.0, "2", True),
            (False, "false", True),
            ("1", "1", False),
            ("abc", "'Abc'", False),
            (None, "null", True),
            ([], "null", False),
        ):
            with self.subTest(value=value, literal=literal):
                record = {"x": value}
                self.assertIs(evaluate(f"x == {literal}", record), expected)
                self.assertIs(evaluate(f"x != {literal}", record), not expected)
                self.assertIs(evaluate(f"x in ['other', {literal}]", record), expected)

                for sequence in (["other", value], ("other", value)):
                    result = evaluate(f"x contains {literal}", {"x": sequence})
                    self.assertIs(result, expected)

    def test_empty_collections(self) -> None:
        self.assertFalse(evaluate("x in []", {"x": None}))
        self.assertFalse(evaluate("x contains null", {"x": []}))
        self.assertFalse(evaluate("x contains 1", {"x": ()}))

    def test_string_containment(self) -> None:
        record = {"x": "alphabet"}
        self.assertTrue(evaluate("x contains 'pha'", record))
        self.assertTrue(evaluate("x contains ''", record))
        self.assertFalse(evaluate("x contains 'PHA'", record))


class OrderingTests(unittest.TestCase):
    def test_numeric_and_lexicographic_order(self) -> None:
        for value, literal, expected in (
            (-2, "-1.5", (True, True, False, False)),
            (3.0, "3", (False, True, False, True)),
            (3.1, "3", (False, False, True, True)),
            ("10", "'2'", (True, True, False, False)),
            ("ab", "'ab'", (False, True, False, True)),
            ("abc", "'ab'", (False, False, True, True)),
        ):
            for operator, result in zip(("<", "<=", ">", ">="), expected):
                with self.subTest(value=value, operator=operator, literal=literal):
                    self.assertIs(evaluate(f"x {operator} {literal}", {"x": value}), result)


class EvaluationErrorTests(unittest.TestCase):
    def test_invalid_ordering(self) -> None:
        for value, literal in (
            (True, "1"), (0, "false"), (False, "true"), (None, "1"),
            (1, "null"), (None, "null"), ("1", "1"), (1, "'1'"),
            ([], "0"), ({}, "'x'"),
        ):
            for operator in ("<", "<=", ">", ">="):
                with self.subTest(value=value, literal=literal, operator=operator):
                    with self.assertRaises(FilterEvaluationError) as caught:
                        evaluate(f"x {operator} {literal}", {"x": value})

                    self.assertIsInstance(caught.exception, FilterError)
                    self.assertIsInstance(caught.exception.message, str)
                    self.assertTrue(caught.exception.message.strip())

    def test_invalid_containment(self) -> None:
        for value in (1, 1.0, True, None, {"x": 1}, {"x"}):
            with self.subTest(value=value), self.assertRaises(FilterEvaluationError):
                evaluate("x contains 'x'", {"x": value})

        for literal in ("1", "0.5", "true", "null"):
            with self.subTest(literal=literal), self.assertRaises(FilterEvaluationError):
                evaluate(f"x contains {literal}", {"x": "abc"})


class ShortCircuitTests(unittest.TestCase):
    def test_only_reached_operands_raise(self) -> None:
        for operator, skip_when in (("AND", False), ("OR", True)):
            for invalid in ("x < 1", "x contains 'a'"):
                with self.subTest(operator=operator, invalid=invalid):
                    query = compile_filter(f"flag == true {operator} {invalid}")
                    self.assertIs(query.matches({"flag": skip_when, "x": None}), skip_when)
                    with self.assertRaises(FilterEvaluationError):
                        query.matches({"flag": not skip_when, "x": None})


class CompiledFilterTests(unittest.TestCase):
    def test_reuse_with_individual_records_and_generators(self) -> None:
        query = compile_filter("enabled == true AND id in [1, 3]")
        self.assertIsInstance(query, CompiledFilter)
        first = {"enabled": True, "id": 3}
        second = {"enabled": True, "id": 1}
        excluded = {"enabled": False, "id": 1}
        self.assertTrue(query.matches(first))
        self.assertFalse(query.matches(excluded))

        records = (record for record in (first, excluded, second, first))
        result = query.filter(records)
        self.assertIsInstance(result, list)
        self.assertEqual(result, [first, second, first])
        self.assertEqual(query.filter(iter(())), [])
        self.assertTrue(query.matches(second))

    def test_compiled_filter_rejects_mutation(self) -> None:
        query = compile_filter("x == 1")
        with self.assertRaises((AttributeError, TypeError)):
            setattr(query, "matches", None)
        self.assertTrue(query.matches({"x": 1}))
