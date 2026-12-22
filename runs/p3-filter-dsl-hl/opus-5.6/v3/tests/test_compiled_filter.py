"""Reusable compiled filters: compilation, matching, and filtering iterables."""

import unittest
from collections.abc import Iterator
from dataclasses import FrozenInstanceError

from filter_dsl import (
    CompiledFilter,
    FilterEvaluationError,
    FilterSyntaxError,
    compile_filter,
)


class CompilationTests(unittest.TestCase):
    def test_compiled_filter_keeps_its_expression(self) -> None:
        compiled_filter = compile_filter(" age >= 18 ")

        self.assertIsInstance(compiled_filter, CompiledFilter)
        self.assertEqual(compiled_filter.expression, " age >= 18 ")

    def test_syntax_errors_surface_at_compile_time(self) -> None:
        with self.assertRaises(FilterSyntaxError) as caught:
            compile_filter("age >=")

        self.assertEqual(caught.exception.position, 6)

    def test_compiled_filter_is_immutable(self) -> None:
        compiled_filter = compile_filter("age >= 18")

        with self.assertRaises(FrozenInstanceError):
            setattr(compiled_filter, "expression", "age < 18")


class MatchesTests(unittest.TestCase):
    def test_each_record_is_judged_independently(self) -> None:
        compiled_filter = compile_filter("age >= 18 AND NOT banned == true")

        results = [
            compiled_filter.matches({"age": 20}),
            compiled_filter.matches({"age": 20, "banned": True}),
            compiled_filter.matches({"age": 10}),
            compiled_filter.matches({"age": 20}),
        ]

        self.assertEqual(results, [True, False, False, True])

    def test_filter_stays_usable_after_an_evaluation_error(self) -> None:
        compiled_filter = compile_filter("age >= 18")

        with self.assertRaises(FilterEvaluationError):
            compiled_filter.matches({"age": None})

        self.assertTrue(compiled_filter.matches({"age": 18}))


class FilterRecordsTests(unittest.TestCase):
    def test_returns_matching_records_in_order(self) -> None:
        first_adult = {"name": "Ann", "age": 40}
        child = {"name": "Bob", "age": 9}
        second_adult = {"name": "Cy", "age": 18}

        adults = compile_filter("age >= 18").filter_records([first_adult, child, second_adult])

        self.assertIsInstance(adults, list)
        self.assertEqual(len(adults), 2)
        self.assertIs(adults[0], first_adult)
        self.assertIs(adults[1], second_adult)

    def test_accepts_a_one_shot_iterator(self) -> None:
        records: Iterator[dict[str, int]] = ({"n": number} for number in range(5))

        matching_records = compile_filter("n > 2").filter_records(records)

        self.assertEqual(matching_records, [{"n": 3}, {"n": 4}])

    def test_returns_an_empty_list_without_matches(self) -> None:
        compiled_filter = compile_filter("n > 2")
        record_lists: tuple[list[dict[str, int]], ...] = ([], [{"n": 1}, {}])

        for records in record_lists:
            with self.subTest(records=records):
                self.assertEqual(compiled_filter.filter_records(records), [])

    def test_evaluation_error_propagates(self) -> None:
        compiled_filter = compile_filter("n > 2")

        with self.assertRaises(FilterEvaluationError):
            compiled_filter.filter_records([{"n": 3}, {"n": "3"}])


if __name__ == "__main__":
    unittest.main()
