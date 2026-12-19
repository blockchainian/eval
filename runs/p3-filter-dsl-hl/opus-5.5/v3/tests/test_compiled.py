"""Tests for compiled filters, one-shot evaluation and the public error API."""

import dataclasses
import importlib
import unittest

from filter_dsl import (
    Filter,
    FilterError,
    FilterEvaluationError,
    FilterSyntaxError,
    compile_filter,
    evaluate,
)


class CompileFilterTest(unittest.TestCase):
    def test_returns_filter_with_source(self) -> None:
        compiled = compile_filter("age >= 18")

        self.assertIsInstance(compiled, Filter)
        self.assertEqual(compiled.source, "age >= 18")
        self.assertIsNotNone(compiled.expression)

    def test_syntax_error_is_raised_at_compile_time(self) -> None:
        with self.assertRaises(FilterSyntaxError) as context:
            compile_filter("x = 1")

        self.assertEqual(context.exception.position, 2)

    def test_syntax_error_at_end_of_input(self) -> None:
        with self.assertRaises(FilterSyntaxError) as context:
            compile_filter("x ==")

        self.assertEqual(context.exception.position, 4)

    def test_empty_source_is_syntax_error(self) -> None:
        with self.assertRaises(FilterSyntaxError) as context:
            compile_filter("   ")

        self.assertEqual(context.exception.position, 3)


class FilterImmutabilityTest(unittest.TestCase):
    def setUp(self) -> None:
        self.compiled = compile_filter("age >= 18")

    def test_assigning_source_raises(self) -> None:
        with self.assertRaises((dataclasses.FrozenInstanceError, AttributeError)):
            self.compiled.source = "age < 18"  # type: ignore[misc]

    def test_assigning_expression_raises(self) -> None:
        other = compile_filter("age < 18").expression

        with self.assertRaises((dataclasses.FrozenInstanceError, AttributeError)):
            self.compiled.expression = other  # type: ignore[misc]

    def test_adding_new_attribute_raises(self) -> None:
        with self.assertRaises((dataclasses.FrozenInstanceError, AttributeError, TypeError)):
            self.compiled.extra = 1  # type: ignore[attr-defined]

    def test_failed_assignment_leaves_filter_unchanged(self) -> None:
        with self.assertRaises((dataclasses.FrozenInstanceError, AttributeError)):
            self.compiled.source = "other"  # type: ignore[misc]

        self.assertEqual(self.compiled.source, "age >= 18")
        self.assertTrue(self.compiled.matches({"age": 20}))


class FilterMatchesTest(unittest.TestCase):
    def test_reuses_one_compiled_filter_across_records(self) -> None:
        compiled = compile_filter("age >= 18 AND status == 'active'")

        self.assertTrue(compiled.matches({"age": 30, "status": "active"}))
        self.assertFalse(compiled.matches({"age": 10, "status": "active"}))
        self.assertFalse(compiled.matches({"age": 30, "status": "banned"}))
        self.assertFalse(compiled.matches({}))
        self.assertTrue(compiled.matches({"age": 18, "status": "active"}))

    def test_returns_bool(self) -> None:
        compiled = compile_filter("tags contains 'a'")

        self.assertIs(compiled.matches({"tags": ["a"]}), True)
        self.assertIs(compiled.matches({"tags": []}), False)

    def test_evaluation_error_propagates(self) -> None:
        compiled = compile_filter("age < 18")

        with self.assertRaises(FilterEvaluationError):
            compiled.matches({"age": "young"})

    def test_evaluation_error_does_not_break_later_matches(self) -> None:
        compiled = compile_filter("age < 18")

        with self.assertRaises(FilterEvaluationError):
            compiled.matches({"age": None})

        self.assertTrue(compiled.matches({"age": 5}))


class FilterFilterTest(unittest.TestCase):
    def setUp(self) -> None:
        self.compiled = compile_filter("score > 5")
        self.records = [
            {"id": 1, "score": 10},
            {"id": 2, "score": 1},
            {"id": 3, "score": 7},
            {"id": 4},
            {"id": 5, "score": 6.5},
        ]

    def test_returns_list_of_matches_in_input_order(self) -> None:
        result = self.compiled.filter(self.records)

        self.assertIsInstance(result, list)
        self.assertEqual([record["id"] for record in result], [1, 3, 5])

    def test_returns_original_record_objects(self) -> None:
        result = self.compiled.filter(self.records)

        self.assertIs(result[0], self.records[0])
        self.assertIs(result[1], self.records[2])
        self.assertIs(result[2], self.records[4])

    def test_does_not_mutate_input(self) -> None:
        snapshot = [dict(record) for record in self.records]

        self.compiled.filter(self.records)

        self.assertEqual(self.records, snapshot)

    def test_accepts_generator(self) -> None:
        result = self.compiled.filter(record for record in self.records)

        self.assertIsInstance(result, list)
        self.assertEqual([record["id"] for record in result], [1, 3, 5])

    def test_accepts_tuple(self) -> None:
        result = self.compiled.filter(tuple(self.records))

        self.assertIsInstance(result, list)
        self.assertEqual([record["id"] for record in result], [1, 3, 5])

    def test_accepts_iterator(self) -> None:
        result = self.compiled.filter(iter(self.records))

        self.assertEqual([record["id"] for record in result], [1, 3, 5])

    def test_empty_input_returns_empty_list(self) -> None:
        self.assertEqual(self.compiled.filter([]), [])
        self.assertEqual(self.compiled.filter(()), [])
        self.assertEqual(self.compiled.filter(iter([])), [])

    def test_no_match_returns_empty_list(self) -> None:
        result = self.compiled.filter([{"score": 1}, {"score": 2}, {}])

        self.assertIsInstance(result, list)
        self.assertEqual(result, [])

    def test_keeps_duplicate_records(self) -> None:
        record = {"score": 9}

        result = self.compiled.filter([record, record])

        self.assertEqual(len(result), 2)
        self.assertIs(result[0], record)
        self.assertIs(result[1], record)

    def test_evaluation_error_in_any_record_raises(self) -> None:
        records = [{"score": 10}, {"score": "high"}, {"score": 7}]

        with self.assertRaises(FilterEvaluationError):
            self.compiled.filter(records)


class EvaluateTest(unittest.TestCase):
    CASES = [
        ("age >= 18", {"age": 18}),
        ("age >= 18", {"age": 17}),
        ("age >= 18", {}),
        ("name == null", {"name": None}),
        ("name == null", {}),
        ("name != null", {}),
        ("flag == 1", {"flag": True}),
        ("n == 1.0", {"n": 1}),
        ("user.role in ['admin', 'owner']", {"user": {"role": "owner"}}),
        ("user.role in []", {"user": {"role": "owner"}}),
        ("tags contains 'x' OR NOT active == true", {"tags": [], "active": False}),
        ("title contains 'py'", {"title": "python"}),
    ]

    def test_matches_compiled_filter(self) -> None:
        for source, record in self.CASES:
            with self.subTest(source=source, record=record):
                self.assertIs(evaluate(source, record), compile_filter(source).matches(record))

    def test_raises_syntax_error(self) -> None:
        with self.assertRaises(FilterSyntaxError):
            evaluate("x in 1", {"x": 1})

    def test_raises_evaluation_error(self) -> None:
        with self.assertRaises(FilterEvaluationError):
            evaluate("x contains 1", {"x": 5})


class ErrorHierarchyTest(unittest.TestCase):
    def test_subclass_relations(self) -> None:
        self.assertTrue(issubclass(FilterError, Exception))
        self.assertTrue(issubclass(FilterSyntaxError, FilterError))
        self.assertTrue(issubclass(FilterEvaluationError, FilterError))
        self.assertFalse(issubclass(FilterSyntaxError, FilterEvaluationError))
        self.assertFalse(issubclass(FilterEvaluationError, FilterSyntaxError))

    def test_base_catches_syntax_error(self) -> None:
        with self.assertRaises(FilterError):
            compile_filter("x ==")

    def test_base_catches_evaluation_error(self) -> None:
        with self.assertRaises(FilterError):
            evaluate("x < 1", {"x": "a"})

    def test_except_clause_catches_both(self) -> None:
        caught: list[type[FilterError]] = []

        for action in (lambda: compile_filter("("), lambda: evaluate("x > true", {"x": 1})):
            try:
                action()
            except FilterError as error:
                caught.append(type(error))

        self.assertEqual(caught, [FilterSyntaxError, FilterEvaluationError])


class ErrorAttributesTest(unittest.TestCase):
    def test_syntax_error_message_and_position(self) -> None:
        error = FilterSyntaxError("unexpected token", 7)

        self.assertEqual(error.message, "unexpected token")
        self.assertEqual(error.position, 7)
        self.assertIn("unexpected token", str(error))

    def test_raised_syntax_error_has_message_and_position(self) -> None:
        with self.assertRaises(FilterSyntaxError) as context:
            compile_filter("a == 1 b")

        self.assertIsInstance(context.exception.message, str)
        self.assertTrue(context.exception.message)
        self.assertEqual(context.exception.position, 7)

    def test_evaluation_error_message(self) -> None:
        error = FilterEvaluationError("bad operand")

        self.assertEqual(error.message, "bad operand")
        self.assertEqual(str(error), "bad operand")

    def test_raised_evaluation_error_has_message(self) -> None:
        with self.assertRaises(FilterEvaluationError) as context:
            evaluate("x < 1", {"x": None})

        self.assertIsInstance(context.exception.message, str)
        self.assertTrue(context.exception.message)


class PublicApiTest(unittest.TestCase):
    def test_all_names_are_importable(self) -> None:
        package = importlib.import_module("filter_dsl")

        self.assertTrue(package.__all__)
        for name in package.__all__:
            with self.subTest(name=name):
                self.assertTrue(hasattr(package, name))

    def test_star_import_exposes_all_names(self) -> None:
        namespace: dict[str, object] = {}

        exec("from filter_dsl import *", namespace)

        package = importlib.import_module("filter_dsl")
        for name in package.__all__:
            with self.subTest(name=name):
                self.assertIn(name, namespace)

    def test_core_api_is_exported(self) -> None:
        package = importlib.import_module("filter_dsl")

        for name in ("Filter", "compile_filter", "evaluate", "FilterError", "FilterSyntaxError", "FilterEvaluationError"):
            with self.subTest(name=name):
                self.assertIn(name, package.__all__)


if __name__ == "__main__":
    unittest.main()
