import unittest
from collections import UserDict, defaultdict

from filter_dsl import (
    CompiledFilter,
    FilterError,
    FilterEvaluationError,
    compile_filter,
    evaluate,
)


class FieldTests(unittest.TestCase):
    def test_missing_paths_and_present_null(self) -> None:
        record = UserDict({"user": UserDict({"profile": {"age": None}})})
        path = "user.profile.age"
        self.assertTrue(evaluate(f"{path} == null", record))
        self.assertFalse(evaluate(f"{path} != null", record))

        for missing in [
            {}, {"user": {}}, {"user": {"profile": None}},
            {"user": {"profile": []}}, {path: None}, defaultdict(dict),
        ]:
            for comparison in ("== null", "== 1", "< 1", "in [null]", "contains 1"):
                with self.subTest(record=missing, comparison=comparison):
                    self.assertIs(evaluate(f"{path} {comparison}", missing), False)
            self.assertTrue(evaluate(f"{path} != null", missing))
            self.assertTrue(evaluate(f"{path} != 1", missing))

    def test_strict_equality_across_comparisons_and_collections(self) -> None:
        for value, literal, equal in [
            (True, "1", False), (True, "1.0", False), (False, "0", False),
            (0.0, "false", False), (1, "true", False), (1, "1.0", True),
            (True, "true", True), (False, "false", True), (None, "null", True),
            ("1", "1", False), ("a", "'a'", True), ([], "null", False),
        ]:
            with self.subTest(value=value, literal=literal):
                record = {"x": value}
                self.assertIs(evaluate(f"x == {literal}", record), equal)
                self.assertIs(evaluate(f"x != {literal}", record), not equal)
                self.assertIs(evaluate(f"x in ['z', {literal}]", record), equal)

                for sequence in (["z", value], ("z", value)):
                    self.assertIs(evaluate(f"x contains {literal}", {"x": sequence}), equal)

    def test_empty_lists_and_substrings(self) -> None:
        self.assertFalse(evaluate("x in []", {"x": None}))
        self.assertTrue(evaluate("x contains 'bc'", {"x": "abcd"}))
        self.assertTrue(evaluate("x contains ''", {"x": "abcd"}))
        self.assertFalse(evaluate("x contains 'BC'", {"x": "abcd"}))

    def test_ordering(self) -> None:
        for value, literal, expected in [
            (2, "2.0", (False, True, False, True)),
            (-1.5, "-1", (True, True, False, False)),
            ("b", "'aa'", (False, False, True, True)),
            ("a", "'a'", (False, True, False, True)),
        ]:
            for op, result in zip(("<", "<=", ">", ">="), expected):
                with self.subTest(value=value, op=op, literal=literal):
                    self.assertIs(evaluate(f"x {op} {literal}", {"x": value}), result)


class EvaluationErrorTests(unittest.TestCase):
    def test_invalid_operands(self) -> None:
        for value, comparison in [
            (True, "< 1"), (False, ">= false"), (1, "> true"), (None, "<= 0"),
            (1, "< null"), ("1", "> 1"), (1, "< 'a'"), ([], "< 1"), ({}, "> 2"),
            ("abc", "contains 1"), ("abc", "contains null"), ("abc", "contains false"),
            (3, "contains 1"), (True, "contains true"), (None, "contains null"),
            ({"key": 1}, "contains 'key'"), ({1}, "contains 1"),
        ]:
            with self.subTest(value=value, comparison=comparison):
                compiled = compile_filter(f"x {comparison}")
                with self.assertRaises(FilterEvaluationError) as caught:
                    compiled.matches({"x": value})

                self.assertIsInstance(caught.exception, FilterError)
                self.assertTrue(caught.exception.message)

    def test_boolean_logic_propagates_errors_on_evaluated_operands(self) -> None:
        for expression in [
            "x == 1 AND x < null", "x == 2 OR x < null",
            "x < null AND x == 2", "x < null OR x == 1",
        ]:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterEvaluationError):
                    evaluate(expression, {"x": 1})


class CompiledFilterTests(unittest.TestCase):
    def test_reuse_with_records_and_one_shot_iterators(self) -> None:
        compiled = compile_filter("x in [1, 2] AND NOT disabled == true")
        self.assertIsInstance(compiled, CompiledFilter)
        with self.assertRaises((AttributeError, TypeError)):
            setattr(compiled, "matches", None)

        first = {"x": 2}
        second = {"x": 1}
        records = [first, {}, {"x": 2, "disabled": True}, second, first]
        self.assertTrue(compiled.matches(first))
        self.assertFalse(compiled.matches(records[2]))
        matches = compiled.filter(iter(records))
        self.assertEqual(matches, [first, second, first])
        self.assertIs(matches[0], first)
        self.assertEqual(compiled.filter([]), [])
        self.assertEqual(compiled.filter([second]), [second])
