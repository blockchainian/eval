import unittest
from collections.abc import Iterator
from dataclasses import FrozenInstanceError

from filter_dsl import CompiledFilter, FilterEvaluationError, FilterSyntaxError, compile_filter


class CompilationTests(unittest.TestCase):
    def test_compiled_filter_exposes_its_source_expression(self) -> None:
        compiled = compile_filter("age >= 18")

        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.expression, "age >= 18")

    def test_syntax_error_is_raised_at_compile_time(self) -> None:
        with self.assertRaises(FilterSyntaxError):
            compile_filter("age >=")

    def test_compiled_filter_cannot_be_modified(self) -> None:
        compiled = compile_filter("age >= 18")

        with self.assertRaises(FrozenInstanceError):
            setattr(compiled, "expression", "age < 18")

        self.assertEqual(compiled.expression, "age >= 18")


class MatchTests(unittest.TestCase):
    def test_one_compiled_filter_matches_many_records_independently(self) -> None:
        compiled = compile_filter("age >= 18 AND NOT banned == true")

        self.assertTrue(compiled.matches({"age": 18}))
        self.assertFalse(compiled.matches({"age": 30, "banned": True}))
        self.assertTrue(compiled.matches({"age": 18}))

    def test_filter_remains_usable_after_an_evaluation_error(self) -> None:
        compiled = compile_filter("age >= 18")

        with self.assertRaises(FilterEvaluationError):
            compiled.matches({"age": None})

        self.assertTrue(compiled.matches({"age": 18}))


class FilterRecordsTests(unittest.TestCase):
    def test_filter_returns_original_matching_records_in_order(self) -> None:
        older: dict[str, object] = {"age": 40}
        child: dict[str, object] = {"age": 7}
        adult: dict[str, object] = {"age": 18}

        matching_records = compile_filter("age >= 18").filter([older, child, adult])

        self.assertIsInstance(matching_records, list)
        self.assertEqual(len(matching_records), 2)
        self.assertIs(matching_records[0], older)
        self.assertIs(matching_records[1], adult)

    def test_filter_accepts_a_one_shot_iterator(self) -> None:
        records: Iterator[dict[str, int]] =({"age": age} for age in (17, 18, 19))

        matching_records = compile_filter("age >= 18").filter(records)

        self.assertEqual(matching_records, [{"age": 18}, {"age": 19}])

    def test_filter_returns_an_empty_list_when_nothing_matches(self) -> None:
        self.assertEqual(compile_filter("age >= 18").filter([{"age": 7}]), [])

    def test_filter_propagates_evaluation_errors(self) -> None:
        with self.assertRaises(FilterEvaluationError):
            compile_filter("age >= 18").filter([{"age": 18}, {"age": None}])


if __name__ == "__main__":
    unittest.main()
