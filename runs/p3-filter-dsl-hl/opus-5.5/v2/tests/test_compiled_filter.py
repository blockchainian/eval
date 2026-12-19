"""Compiled filters: reuse across records, filtering iterables, immutability."""

import dataclasses
import unittest

from filter_dsl import Filter, FilterEvaluationError, FilterSyntaxError, compile_filter

PEOPLE = [
    {"name": "Ann", "age": 34, "tags": ["admin", "dev"]},
    {"name": "Bob", "age": 17, "tags": ["dev"]},
    {"name": "Cy", "age": 51},
    {"name": "Dee", "age": None, "tags": ("admin",)},
]


class CompiledFilterTest(unittest.TestCase):
    def test_match_reuses_one_compiled_filter(self) -> None:
        adult = compile_filter("age >= 18")
        self.assertIsInstance(adult, Filter)
        self.assertEqual(adult.expression, "age >= 18")
        self.assertEqual(
            [adult.match(person) for person in PEOPLE[:3]],
            [True, False, True],
        )
        self.assertFalse(adult.match({}))

    def test_filter_returns_matching_records_in_order(self) -> None:
        cases = [
            ("age != null AND age >= 18", ["Ann", "Cy"]),
            ("tags contains 'admin'", ["Ann", "Dee"]),
            ("age == null OR name in ['Bob', 'Zed']", ["Bob", "Dee"]),
            ("NOT tags contains 'dev'", ["Cy", "Dee"]),
            ("name in []", []),
        ]
        for expression, names in cases:
            with self.subTest(expression=expression):
                matched = compile_filter(expression).filter(PEOPLE)
                self.assertIsInstance(matched, list)
                self.assertEqual([person["name"] for person in matched], names)

    def test_filter_returns_original_record_objects(self) -> None:
        matched = compile_filter("name == 'Ann'").filter(PEOPLE)
        self.assertIs(matched[0], PEOPLE[0])

    def test_filter_accepts_any_iterable(self) -> None:
        records = (person for person in PEOPLE)
        self.assertEqual(len(compile_filter("age != null AND age > 0").filter(records)), 3)
        self.assertEqual(compile_filter("age > 0").filter([]), [])

    def test_filter_propagates_evaluation_errors(self) -> None:
        with self.assertRaises(FilterEvaluationError):
            compile_filter("age > 0 AND name > 0").filter(PEOPLE)

    def test_compile_reports_syntax_errors(self) -> None:
        with self.assertRaises(FilterSyntaxError) as context:
            compile_filter("age >")
        self.assertEqual(context.exception.position, 5)

    def test_filter_is_immutable(self) -> None:
        adult = compile_filter("age >= 18")
        with self.assertRaises(dataclasses.FrozenInstanceError):
            adult.expression = "age < 18"  # type: ignore[misc]
        with self.assertRaises(dataclasses.FrozenInstanceError):
            adult.tree.operand = 0  # type: ignore[union-attr]
        self.assertEqual(adult.match({"age": 20}), True)

    def test_filters_compare_by_expression(self) -> None:
        self.assertEqual(compile_filter("a == 1"), compile_filter("a == 1"))
        self.assertEqual(hash(compile_filter("a == 1")), hash(compile_filter("a == 1")))
        self.assertNotEqual(compile_filter("a == 1"), compile_filter("a == 2"))


if __name__ == "__main__":
    unittest.main()
