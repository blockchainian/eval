import dataclasses
import unittest
from types import MappingProxyType

from filter_dsl import (
    FilterError,
    FilterEvaluationError,
    compile_filter,
    evaluate_filter,
)


class FieldResolutionTests(unittest.TestCase):
    def test_dotted_path_resolves_through_nested_mappings(self) -> None:
        record = {"user": MappingProxyType({"profile": {"age": 30}})}

        is_match = evaluate_filter("user.profile.age == 30", record)

        self.assertIs(is_match, True)

    def test_unresolvable_path_is_missing_rather_than_null(self) -> None:
        records: dict[str, dict[str, object]] = {
            "absent root key": {},
            "absent nested key": {"user": {}},
            "null intermediate": {"user": None},
            "string intermediate": {"user": "age"},
            "list intermediate": {"user": ["age"]},
        }

        for record_shape, record in records.items():
            with self.subTest(record_shape=record_shape):
                self.assertIs(evaluate_filter("user.age == null", record), False)


class EqualityTests(unittest.TestCase):
    def test_equality_is_strict_and_inequality_is_its_negation(self) -> None:
        equality_cases: tuple[tuple[object, str, bool], ...] = (
            (True, "true", True),
            (True, "1", False),
            (False, "0", False),
            (True, "1.0", False),
            (1, "true", False),
            (1, "1.0", True),
            (1.0, "1", True),
            ("1", "1", False),
            (None, "null", True),
            (None, "false", False),
            (0, "null", False),
        )

        for field_value, literal, is_equal in equality_cases:
            with self.subTest(field_value=field_value, literal=literal):
                record = {"field": field_value}

                self.assertIs(evaluate_filter(f"field == {literal}", record), is_equal)
                self.assertIs(evaluate_filter(f"field != {literal}", record), not is_equal)

    def test_missing_field_is_unequal_to_every_literal(self) -> None:
        for literal in ("null", "1"):
            with self.subTest(literal=literal):
                self.assertIs(evaluate_filter(f"field == {literal}", {}), False)
                self.assertIs(evaluate_filter(f"field != {literal}", {}), True)


class OrderingTests(unittest.TestCase):
    def test_ordering_operators_respect_boundaries(self) -> None:
        ordering_cases = (
            ("<", True, False, False),
            ("<=", True, True, False),
            (">", False, False, True),
            (">=", False, True, True),
        )

        for operator, is_below_match, is_equal_match, is_above_match in ordering_cases:
            with self.subTest(operator=operator):
                ordering_filter = compile_filter(f"score {operator} 5")

                self.assertIs(ordering_filter.matches({"score": 4}), is_below_match)
                self.assertIs(ordering_filter.matches({"score": 5}), is_equal_match)
                self.assertIs(ordering_filter.matches({"score": 6}), is_above_match)

    def test_int_and_float_are_mutually_ordered(self) -> None:
        is_match = evaluate_filter("score > 4.5", {"score": 5})

        self.assertIs(is_match, True)

    def test_strings_are_ordered_lexicographically(self) -> None:
        is_match = evaluate_filter("version < '9'", {"version": "10"})

        self.assertIs(is_match, True)

    def test_missing_field_never_matches_an_ordering(self) -> None:
        for operator in ("<", "<=", ">", ">="):
            with self.subTest(operator=operator):
                self.assertIs(evaluate_filter(f"score {operator} null", {}), False)

    def test_invalid_operand_types_raise_evaluation_error(self) -> None:
        invalid_operand_cases: tuple[tuple[object, str], ...] = (
            (None, "1"),
            (None, "null"),
            (True, "1"),
            (True, "false"),
            (1, "true"),
            (1, "null"),
            ("1", "1"),
            (1, "'1'"),
            ([1], "1"),
            ({"a": 1}, "1"),
        )

        for field_value, literal in invalid_operand_cases:
            with self.subTest(field_value=field_value, literal=literal):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_filter(f"field >= {literal}", {"field": field_value})

    def test_evaluation_error_is_a_filter_error_with_message(self) -> None:
        with self.assertRaises(FilterError) as raised:
            evaluate_filter("score < 1", {"score": None})

        evaluation_error = raised.exception
        self.assertIsInstance(evaluation_error, FilterEvaluationError)
        self.assertIsInstance(evaluation_error.message, str)
        self.assertTrue(evaluation_error.message)


class MembershipTests(unittest.TestCase):
    def test_membership_uses_strict_equality(self) -> None:
        membership_cases: tuple[tuple[object, str, bool], ...] = (
            ("b", "['a', 'b']", True),
            ("c", "['a', 'b']", False),
            (1, "[1.0]", True),
            (True, "[1, 1.0]", False),
            (0, "[false]", False),
            (None, "[null]", True),
            ([1], "[1]", False),
            (1, "[]", False),
        )

        for field_value, literal_list, is_member in membership_cases:
            with self.subTest(field_value=field_value, literal_list=literal_list):
                self.assertIs(
                    evaluate_filter(f"field in {literal_list}", {"field": field_value}),
                    is_member,
                )

    def test_missing_field_is_not_a_member(self) -> None:
        is_match = evaluate_filter("field in [null]", {})

        self.assertIs(is_match, False)


class ContainmentTests(unittest.TestCase):
    def test_string_field_matches_substring(self) -> None:
        title_filter = compile_filter("title contains 'dog'")

        self.assertIs(title_filter.matches({"title": "hotdogs"}), True)
        self.assertIs(title_filter.matches({"title": "cats"}), False)

    def test_sequence_field_matches_element_with_strict_equality(self) -> None:
        containment_cases: tuple[tuple[object, str, bool], ...] = (
            (["a", "b"], "'b'", True),
            (("a", "b"), "'b'", True),
            (["ab"], "'a'", False),
            ([1], "1.0", True),
            ([True], "1", False),
            ((None,), "null", True),
        )

        for field_value, literal, is_contained in containment_cases:
            with self.subTest(field_value=field_value, literal=literal):
                self.assertIs(
                    evaluate_filter(f"field contains {literal}", {"field": field_value}),
                    is_contained,
                )

    def test_missing_field_contains_nothing(self) -> None:
        is_match = evaluate_filter("field contains null", {})

        self.assertIs(is_match, False)

    def test_string_field_rejects_non_string_literals(self) -> None:
        for literal in ("1", "1.5", "true", "null"):
            with self.subTest(literal=literal):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_filter(f"title contains {literal}", {"title": "1 true null"})

    def test_non_container_field_raises_evaluation_error(self) -> None:
        field_values: tuple[object, ...] = (1, True, None, {"a": 1})

        for field_value in field_values:
            with self.subTest(field_value=field_value):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_filter("field contains 'a'", {"field": field_value})


class ShortCircuitTests(unittest.TestCase):
    def test_and_skips_right_operand_only_when_left_is_false(self) -> None:
        guarded_filter = compile_filter("kind == 'number' AND amount > 1")

        is_match = guarded_filter.matches({"kind": "text", "amount": "many"})

        self.assertIs(is_match, False)
        with self.assertRaises(FilterEvaluationError):
            guarded_filter.matches({"kind": "number", "amount": "many"})

    def test_or_skips_right_operand_only_when_left_is_true(self) -> None:
        guarded_filter = compile_filter("kind == 'text' OR amount > 1")

        is_match = guarded_filter.matches({"kind": "text", "amount": "many"})

        self.assertIs(is_match, True)
        with self.assertRaises(FilterEvaluationError):
            guarded_filter.matches({"kind": "number", "amount": "many"})

    def test_short_circuit_skips_entire_parenthesized_operand(self) -> None:
        record = {"kind": "text", "amount": "many"}

        is_match = evaluate_filter(
            "kind == 'number' AND (NOT amount > 1 OR amount < 1)", record
        )

        self.assertIs(is_match, False)


class CompiledFilterTests(unittest.TestCase):
    def test_compiled_filter_is_reusable_after_evaluation_error(self) -> None:
        adult_filter = compile_filter("age >= 18")

        with self.assertRaises(FilterEvaluationError):
            adult_filter.matches({"age": "unknown"})

        self.assertIs(adult_filter.matches({"age": 20}), True)
        self.assertIs(adult_filter.matches({"age": 10}), False)

    def test_filter_records_lists_original_matches_in_order(self) -> None:
        adult_filter = compile_filter("age >= 18")
        first_adult = {"age": 40}
        second_adult = {"age": 18}
        record_iterator = iter([first_adult, {"age": 10}, {}, second_adult])

        adult_records = adult_filter.filter_records(record_iterator)

        self.assertIsInstance(adult_records, list)
        self.assertEqual(len(adult_records), 2)
        self.assertIs(adult_records[0], first_adult)
        self.assertIs(adult_records[1], second_adult)

    def test_compiled_filter_fields_cannot_be_reassigned(self) -> None:
        adult_filter = compile_filter("age >= 18")
        filter_fields = dataclasses.fields(adult_filter)

        self.assertTrue(filter_fields)
        for filter_field in filter_fields:
            with self.subTest(filter_field=filter_field.name):
                with self.assertRaises(dataclasses.FrozenInstanceError):
                    setattr(adult_filter, filter_field.name, None)


if __name__ == "__main__":
    unittest.main()
