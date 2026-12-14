import unittest
from types import MappingProxyType

from filter_dsl import (
    CompiledFilter,
    FilterError,
    FilterEvaluationError,
    FilterSyntaxError,
    compile_filter,
    evaluate,
)


class CompiledFilterTests(unittest.TestCase):
    def test_reuse_across_records_and_iterators(self) -> None:
        query = compile_filter("active == true AND user.id in [1, 3]")
        first = MappingProxyType({"active": True, "user": {"id": 3}})
        second = {"active": True, "user": {"id": 1}}
        records = [first, {}, second, first]

        self.assertIsInstance(query, CompiledFilter)
        self.assertTrue(query.matches(first))
        self.assertFalse(query.matches({}))

        result = query.filter(iter(records))
        self.assertEqual(result, [first, second, first])
        self.assertIs(result[0], first)
        self.assertIs(result[1], second)
        self.assertEqual(query.filter([]), [])

    def test_prevent_mutating_compiled_expression(self) -> None:
        query = compile_filter("x in [1, 2]")
        with self.assertRaises(AttributeError):
            setattr(query, "_expression", None)

        self.assertTrue(query.matches({"x": 2}))

    def test_reuse_after_evaluation_error(self) -> None:
        query = compile_filter("age >= 18")
        with self.assertRaises(FilterEvaluationError):
            query.filter([{"age": 20}, {"age": None}])

        self.assertTrue(query.matches({"age": 18}))


class ErrorTests(unittest.TestCase):
    def test_report_syntax_error_even_on_skipped_branch(self) -> None:
        expression = "x == 1 OR y =="
        with self.assertRaises(FilterError) as error:
            evaluate(expression, {"x": 1})

        self.assertIsInstance(error.exception, FilterSyntaxError)
        self.assertEqual(error.exception.offset, len(expression))
        self.assertTrue(error.exception.message)

    def test_report_type_error_as_filter_error(self) -> None:
        with self.assertRaises(FilterError) as error:
            evaluate("x < null", {"x": 1})

        self.assertIsInstance(error.exception, FilterEvaluationError)
        self.assertTrue(error.exception.message)
