import dataclasses
import unittest

from filter_dsl import FilterEvaluationError, compile_filter


class CompiledFilterTests(unittest.TestCase):
    def test_matches_many_records(self) -> None:
        adult_filter = compile_filter("age >= 18")

        self.assertIs(adult_filter.matches({"age": 20}), True)
        self.assertIs(adult_filter.matches({"age": 10}), False)
        self.assertIs(adult_filter.matches({"age": 18}), True)

    def test_selects_original_records_in_order_from_any_iterable(self) -> None:
        records = [{"n": 3}, {"n": 1}, {}, {"n": 2}]

        selected_records = compile_filter("n >= 2").select_matching(iter(records))

        self.assertIsInstance(selected_records, list)
        self.assertEqual(selected_records, [{"n": 3}, {"n": 2}])
        self.assertIs(selected_records[0], records[0])

    def test_selects_nothing_from_no_records(self) -> None:
        self.assertEqual(compile_filter("n == 1").select_matching([]), [])

    def test_remains_usable_after_an_evaluation_error(self) -> None:
        small_filter = compile_filter("n < 2")

        with self.assertRaises(FilterEvaluationError):
            small_filter.select_matching([{"n": 1}, {"n": None}])

        self.assertEqual(small_filter.select_matching([{"n": 1}]), [{"n": 1}])

    def test_is_immutable(self) -> None:
        compiled_filter = compile_filter("n == 1")

        with self.assertRaises(dataclasses.FrozenInstanceError):
            setattr(compiled_filter, "expression", "n == 2")


if __name__ == "__main__":
    unittest.main()
