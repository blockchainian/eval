import dataclasses
import unittest
from collections.abc import Iterator, Mapping

from filter_dsl.compiled import CompiledFilter, compile_filter, evaluate
from filter_dsl.errors import FilterEvaluationError, FilterSyntaxError

RECORDS: list[Mapping[str, object]] = [
    {"name": "ann", "age": 31, "tags": ["admin", "ops"]},
    {"name": "bob", "age": 17, "tags": []},
    {"name": "cid", "age": 45, "tags": ["ops"]},
    {"name": "dee"},
]


class CompileFilterTest(unittest.TestCase):
    def test_keeps_source_and_expression(self) -> None:
        compiled = compile_filter("age >= 18")

        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, "age >= 18")
        self.assertIsNotNone(compiled.expression)

    def test_is_immutable(self) -> None:
        compiled = compile_filter("age >= 18")

        with self.assertRaises(dataclasses.FrozenInstanceError):
            compiled.source = "age < 18"  # type: ignore[misc]

    def test_syntax_error_is_raised(self) -> None:
        with self.assertRaises(FilterSyntaxError):
            compile_filter("age >=")


class MatchesTest(unittest.TestCase):
    def test_matches_single_record(self) -> None:
        compiled = compile_filter("age >= 18 AND tags contains 'ops'")

        self.assertTrue(compiled.matches(RECORDS[0]))
        self.assertFalse(compiled.matches(RECORDS[1]))

    def test_reusable_across_records(self) -> None:
        compiled = compile_filter("name in ['ann', 'dee']")

        results = [compiled.matches(record) for record in RECORDS]

        self.assertEqual(results, [True, False, False, True])

    def test_nested_path(self) -> None:
        compiled = compile_filter("user.profile.age > 20")

        self.assertTrue(compiled.matches({"user": {"profile": {"age": 21}}}))
        self.assertFalse(compiled.matches({"user": "flat"}))

    def test_evaluation_error_propagates(self) -> None:
        compiled = compile_filter("name < 1")

        with self.assertRaises(FilterEvaluationError):
            compiled.matches(RECORDS[0])

    def test_short_circuit_skips_error(self) -> None:
        compiled = compile_filter("age < 18 AND name < 1")

        self.assertFalse(compiled.matches(RECORDS[0]))


class FilterTest(unittest.TestCase):
    def test_filters_list_in_order(self) -> None:
        compiled = compile_filter("age >= 18 OR NOT age >= 0")

        self.assertEqual(compiled.filter(RECORDS), [RECORDS[0], RECORDS[2], RECORDS[3]])

    def test_filters_generator(self) -> None:
        compiled = compile_filter("tags contains 'ops'")

        def generate_records() -> Iterator[Mapping[str, object]]:
            yield from RECORDS

        result = compiled.filter(generate_records())

        self.assertIsInstance(result, list)
        self.assertEqual(result, [RECORDS[0], RECORDS[2]])

    def test_no_matches_returns_empty_list(self) -> None:
        compiled = compile_filter("age > 100")

        self.assertEqual(compiled.filter(RECORDS), [])

    def test_returns_same_record_objects(self) -> None:
        compiled = compile_filter("name == 'ann'")

        self.assertIs(compiled.filter(RECORDS)[0], RECORDS[0])


class EvaluateTest(unittest.TestCase):
    def test_evaluates_once(self) -> None:
        self.assertTrue(evaluate("flag == true AND count == 1.0", {"flag": True, "count": 1}))
        self.assertFalse(evaluate("flag == 1", {"flag": True}))

    def test_missing_versus_null(self) -> None:
        self.assertTrue(evaluate("x == null", {"x": None}))
        self.assertFalse(evaluate("x == null", {}))
        self.assertTrue(evaluate("x != null", {}))

    def test_syntax_error_is_raised(self) -> None:
        with self.assertRaises(FilterSyntaxError):
            evaluate("x == [1]", {"x": 1})


if __name__ == "__main__":
    unittest.main()
