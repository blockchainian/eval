"""Evaluation semantics and compiled filter behavior."""

import unittest
from dataclasses import FrozenInstanceError
from types import MappingProxyType

from filter_dsl import FilterError, FilterEvaluationError, compile_filter, evaluate


class EvaluationTestCase(unittest.TestCase):
    def assert_results(self, record: dict[str, object], expected_results: dict[str, bool]) -> None:
        for expression, expected_result in expected_results.items():
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, record), expected_result)

    def assert_evaluation_errors(self, record: dict[str, object], expressions: list[str]) -> None:
        for expression in expressions:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterEvaluationError) as caught:
                    evaluate(expression, record)

                self.assertIsInstance(caught.exception, FilterError)
                self.assertTrue(caught.exception.message)


class FieldResolutionTests(EvaluationTestCase):
    def test_nested_mappings(self) -> None:
        record: dict[str, object] = {"user": MappingProxyType({"profile": {"age": 30}})}

        self.assert_results(record, {"user.profile.age == 30": True, "user . profile . age > 30": False})

    def test_non_mapping_intermediates_are_missing(self) -> None:
        record: dict[str, object] = {"text": "abc", "nothing": None, "numbers": [1]}

        self.assert_results(
            record,
            {"text.upper != null": True, "nothing.x == null": False, "numbers.x == null": False},
        )

    def test_dotted_keys_are_not_matched_literally(self) -> None:
        self.assert_results({"a.b": 1}, {"a.b == 1": False})


class EqualityTests(EvaluationTestCase):
    def test_missing_field(self) -> None:
        self.assert_results(
            {}, {"x == null": False, "x != null": True, "x == 1": False, "x != 1": True}
        )

    def test_present_null(self) -> None:
        self.assert_results(
            {"x": None},
            {"x == null": True, "x != null": False, "x == 0": False, "x == false": False},
        )

    def test_booleans_never_equal_numbers(self) -> None:
        record: dict[str, object] = {"yes": True, "no": False, "one": 1, "zero": 0.0}

        self.assert_results(
            record,
            {
                "yes == true": True,
                "yes == false": False,
                "yes == 1": False,
                "yes == 1.0": False,
                "yes != 1": True,
                "no == 0": False,
                "one == true": False,
                "zero == false": False,
            },
        )

    def test_integers_equal_floats(self) -> None:
        self.assert_results({"i": 1, "f": 1.0}, {"i == 1.0": True, "f == 1": True, "f != 1": False})

    def test_mismatched_types_are_unequal(self) -> None:
        self.assert_results({"x": "1", "y": [1]}, {"x == 1": False, "x != 1": True, "y == 1": False})


class OrderingTests(EvaluationTestCase):
    def test_numbers(self) -> None:
        self.assert_results(
            {"x": 5},
            {
                "x < 5": False,
                "x <= 5": True,
                "x > 4.5": True,
                "x >= 5.0": True,
                "x >= 6": False,
                "x > -1": True,
            },
        )

    def test_strings(self) -> None:
        self.assert_results({"x": "b"}, {"x > 'a'": True, "x < 'a'": False, "x <= 'b'": True})

    def test_missing_field_is_false(self) -> None:
        self.assert_results(
            {}, {"x < 1": False, "x <= 1": False, "x > 1": False, "x >= null": False}
        )

    def test_unsupported_types(self) -> None:
        record: dict[str, object] = {
            "number": 1,
            "text": "a",
            "flag": True,
            "nothing": None,
            "list": [1],
            "map": {},
        }

        self.assert_evaluation_errors(
            record,
            [
                "number < 'a'",
                "number < true",
                "number >= null",
                "text > 1",
                "flag < 2",
                "flag <= true",
                "nothing < 1",
                "nothing <= null",
                "list > 0",
                "map > 0",
            ],
        )


class MembershipTests(EvaluationTestCase):
    def test_uses_strict_equality(self) -> None:
        self.assert_results(
            {"one": 1, "yes": True, "nothing": None},
            {
                "one in ['a', 1.0]": True,
                "one in [true]": False,
                "yes in [1, 1.0]": False,
                "yes in [1, true]": True,
                "nothing in [null]": True,
                "nothing in [0, false, '']": False,
            },
        )

    def test_empty_list(self) -> None:
        self.assert_results({"x": 1}, {"x in []": False, "x in [ ]": False})

    def test_missing_field_is_false(self) -> None:
        self.assert_results({}, {"x in [null]": False})


class ContainmentTests(EvaluationTestCase):
    def test_substrings(self) -> None:
        self.assert_results({"x": "hello"}, {"x contains 'ell'": True, "x contains 'z'": False})

    def test_sequences_use_strict_equality(self) -> None:
        self.assert_results(
            {"list": [1, "ab"], "tuple": (True, None)},
            {
                "list contains 1.0": True,
                "list contains true": False,
                "list contains 'a'": False,
                "tuple contains true": True,
                "tuple contains 1": False,
                "tuple contains null": True,
            },
        )

    def test_missing_field_is_false(self) -> None:
        self.assert_results({}, {"x contains 1": False})

    def test_unsupported_types(self) -> None:
        record: dict[str, object] = {
            "text": "a1",
            "number": 1,
            "flag": True,
            "nothing": None,
            "map": {"a": 1},
        }

        self.assert_evaluation_errors(
            record,
            [
                "text contains 1",
                "text contains null",
                "number contains 1",
                "flag contains true",
                "nothing contains null",
                "map contains 'a'",
            ],
        )


class ShortCircuitTests(EvaluationTestCase):
    record: dict[str, object] = {"a": 1, "bad": None}

    def test_skips_errors_in_the_unevaluated_operand(self) -> None:
        self.assert_results(self.record, {"a == 2 and bad < 1": False, "a == 1 or bad < 1": True})

    def test_raises_errors_in_evaluated_operands(self) -> None:
        self.assert_evaluation_errors(
            self.record,
            ["a == 1 and bad < 1", "a == 2 or bad < 1", "bad < 1 and a == 2", "bad < 1 or a == 1"],
        )


class CompiledFilterTests(unittest.TestCase):
    def test_matches_many_records(self) -> None:
        adult_filter = compile_filter("age >= 18")

        self.assertIs(adult_filter.matches({"age": 20}), True)
        self.assertIs(adult_filter.matches({"age": 10}), False)
        self.assertIs(adult_filter.matches({"age": 20}), True)

    def test_filters_an_iterable_into_an_ordered_list(self) -> None:
        records = [{"age": 20}, {"age": 10}, {}, {"age": 18}]
        adult_filter = compile_filter("age >= 18")

        adults = adult_filter.filter(record for record in records)

        self.assertEqual(adults, [{"age": 20}, {"age": 18}])
        self.assertIs(adults[0], records[0])
        self.assertEqual(adult_filter.filter([]), [])

    def test_filter_propagates_evaluation_errors(self) -> None:
        with self.assertRaises(FilterEvaluationError):
            compile_filter("age >= 18").filter([{"age": 20}, {"age": "20"}])

    def test_is_immutable(self) -> None:
        compiled_filter = compile_filter("x == 1")

        with self.assertRaises(FrozenInstanceError):
            setattr(compiled_filter, "expression", "x == 2")


if __name__ == "__main__":
    unittest.main()
