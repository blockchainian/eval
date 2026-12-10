"""Reusable compiled filters and the public error types."""

import dataclasses
import types
import unittest

import filter_dsl
from filter_dsl import (
    Filter,
    FilterError,
    FilterEvaluationError,
    FilterSyntaxError,
    compile_filter,
    evaluate,
)


class TestCompileFilter(unittest.TestCase):
    def test_returns_filter_with_original_expression(self) -> None:
        expression = "  age >= 18 AND NOT banned == true "

        compiled = compile_filter(expression)

        self.assertIsInstance(compiled, Filter)
        self.assertEqual(compiled.expression, expression)

    def test_raises_syntax_errors_at_compile_time(self) -> None:
        cases = [("x ==", 4), ("x == 1 y", 7), ('x == "abc', 5)]

        for expression, position in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as context:
                    compile_filter(expression)

                self.assertEqual(context.exception.position, position)

    def test_filter_is_immutable(self) -> None:
        compiled = compile_filter("x == 1")

        with self.assertRaises(dataclasses.FrozenInstanceError):
            compiled.expression = "x == 2"  # type: ignore[misc]

        self.assertEqual(compiled.expression, "x == 1")
        self.assertTrue(compiled.matches({"x": 1}))
        self.assertFalse(compiled.matches({"x": 2}))

    def test_public_names_are_exported(self) -> None:
        expected = {
            "Filter",
            "FilterError",
            "FilterEvaluationError",
            "FilterSyntaxError",
            "compile_filter",
            "evaluate",
        }

        self.assertTrue(expected.issubset(set(filter_dsl.__all__)))


class TestMatches(unittest.TestCase):
    def test_matches_single_records(self) -> None:
        compiled = compile_filter('user.age >= 18 AND user.country in ["JP", "US"]')
        cases = [
            ({"user": {"age": 20, "country": "JP"}}, True),
            ({"user": {"age": 18, "country": "US"}}, True),
            ({"user": {"age": 17, "country": "JP"}}, False),
            ({"user": {"age": 30, "country": "FR"}}, False),
            ({"user": {"country": "JP"}}, False),
            ({}, False),
        ]

        for record, expected in cases:
            with self.subTest(record=record):
                self.assertIs(compiled.matches(record), expected)

    def test_is_reusable_across_calls(self) -> None:
        compiled = compile_filter("x == 1")

        results = [compiled.matches({"x": value}) for value in [1, 2, 1, True, 1.0]]

        self.assertEqual(results, [True, False, True, False, True])

    def test_accepts_any_mapping(self) -> None:
        compiled = compile_filter("x == 1")

        self.assertTrue(compiled.matches(types.MappingProxyType({"x": 1})))

    def test_raises_evaluation_errors(self) -> None:
        compiled = compile_filter("x > 1")

        with self.assertRaises(FilterEvaluationError):
            compiled.matches({"x": "a"})

        self.assertTrue(compiled.matches({"x": 2}))

    def test_agrees_with_evaluate(self) -> None:
        expressions = [
            "x == 1",
            "x != null",
            "NOT x in [1, 2] OR y contains \"a\"",
            "x >= 1 AND y == \"abc\"",
        ]
        records = [{}, {"x": 1, "y": "abc"}, {"x": 3, "y": "zzz"}, {"x": 0, "y": ["a"]}]

        for expression in expressions:
            compiled = compile_filter(expression)
            for record in records:
                with self.subTest(expression=expression, record=record):
                    self.assertIs(compiled.matches(record), evaluate(expression, record))


class TestFilterRecords(unittest.TestCase):
    def test_returns_matching_records_in_order(self) -> None:
        records = [
            {"id": 1, "score": 10},
            {"id": 2, "score": 3},
            {"id": 3, "score": 7},
            {"id": 4},
            {"id": 5, "score": 5},
        ]
        compiled = compile_filter("score >= 5")

        result = compiled.filter(records)

        self.assertIs(type(result), list)
        self.assertEqual([record["id"] for record in result], [1, 3, 5])
        self.assertIs(result[0], records[0])
        self.assertIs(result[1], records[2])
        self.assertIs(result[2], records[4])

    def test_accepts_any_iterable(self) -> None:
        compiled = compile_filter("x == 1")
        records = ({"x": 1}, {"x": 2}, {"x": 1})

        from_tuple = compiled.filter(records)
        from_generator = compiled.filter(record for record in records)

        self.assertEqual(from_tuple, [{"x": 1}, {"x": 1}])
        self.assertEqual(from_generator, [{"x": 1}, {"x": 1}])
        self.assertIs(type(from_generator), list)

    def test_empty_input_and_no_matches_give_empty_list(self) -> None:
        compiled = compile_filter("x == 1")

        self.assertEqual(compiled.filter([]), [])
        self.assertEqual(compiled.filter([{"x": 2}, {}]), [])

    def test_keeps_duplicate_record_objects(self) -> None:
        record = {"x": 1}
        compiled = compile_filter("x == 1")

        result = compiled.filter([record, record])

        self.assertEqual(len(result), 2)
        self.assertIs(result[0], record)
        self.assertIs(result[1], record)

    def test_short_circuit_applies_per_record(self) -> None:
        compiled = compile_filter("kind == \"num\" AND value > 1")
        records = [
            {"kind": "num", "value": 2},
            {"kind": "flag", "value": True},
            {"kind": "num", "value": 0},
        ]

        result = compiled.filter(records)

        self.assertEqual(result, [records[0]])

    def test_raises_evaluation_errors(self) -> None:
        compiled = compile_filter("value > 1")

        with self.assertRaises(FilterEvaluationError):
            compiled.filter([{"value": 2}, {"value": True}])


class TestErrorTypes(unittest.TestCase):
    def test_hierarchy(self) -> None:
        self.assertTrue(issubclass(FilterError, Exception))
        self.assertTrue(issubclass(FilterSyntaxError, FilterError))
        self.assertTrue(issubclass(FilterEvaluationError, FilterError))
        self.assertFalse(issubclass(FilterSyntaxError, FilterEvaluationError))
        self.assertFalse(issubclass(FilterEvaluationError, FilterSyntaxError))

    def test_syntax_error_fields_and_text(self) -> None:
        error = FilterSyntaxError("unexpected token", 3)

        self.assertEqual(error.message, "unexpected token")
        self.assertEqual(error.position, 3)
        self.assertEqual(str(error), "unexpected token at position 3")

    def test_evaluation_error_fields_and_text(self) -> None:
        error = FilterEvaluationError("cannot compare")

        self.assertEqual(error.message, "cannot compare")
        self.assertEqual(str(error), "cannot compare")

    def test_raised_syntax_error_text_includes_position(self) -> None:
        expression = "x == 1 AND"

        with self.assertRaises(FilterSyntaxError) as context:
            compile_filter(expression)

        error = context.exception
        self.assertEqual(error.position, len(expression))
        self.assertEqual(str(error), f"{error.message} at position {len(expression)}")


if __name__ == "__main__":
    unittest.main()
