import unittest
from types import MappingProxyType

from filter_dsl import FilterError, FilterEvaluationError, evaluate


class FieldResolutionTests(unittest.TestCase):
    def test_dotted_path_resolves_through_nested_mappings(self) -> None:
        record = MappingProxyType({"user": MappingProxyType({"profile": {"age": 42}})})

        self.assertTrue(evaluate("user.profile.age == 42", record))

    def test_path_through_non_mapping_is_missing(self) -> None:
        for intermediate in (None, 7, "age", ["age"]):
            with self.subTest(intermediate=intermediate):
                self.assertTrue(evaluate("user.age != null", {"user": intermediate}))

    def test_dotted_path_does_not_match_a_flat_dotted_key(self) -> None:
        self.assertFalse(evaluate("user.age == 42", {"user.age": 42}))


class NullAndMissingTests(unittest.TestCase):
    def test_missing_field_is_distinct_from_present_null(self) -> None:
        missing: dict[str, object] = {}
        present_null: dict[str, object] = {"x": None}
        cases = (
            ("x == null", missing, False),
            ("x != null", missing, True),
            ("x == null", present_null, True),
            ("x != null", present_null, False),
        )

        for expression, record, expected_result in cases:
            with self.subTest(expression=expression, record=record):
                self.assertIs(evaluate(expression, record), expected_result)

    def test_missing_field_is_unequal_to_a_non_null_literal(self) -> None:
        self.assertFalse(evaluate("x == 1", {}))
        self.assertTrue(evaluate("x != 1", {}))


class StrictEqualityTests(unittest.TestCase):
    def test_equality_and_inequality_follow_strict_types(self) -> None:
        cases: tuple[tuple[object, str, bool], ...] = (
            (True, "true", True),
            (True, "1", False),
            (True, "1.0", False),
            (False, "0", False),
            (1, "true", False),
            (0, "false", False),
            (1.0, "true", False),
            (1, "1.0", True),
            (1.0, "1", True),
            ("1", "1", False),
            (None, "false", False),
            ("a", "'a'", True),
            ("a", "'A'", False),
        )

        for field_value, literal, expected_equal in cases:
            with self.subTest(field_value=field_value, literal=literal):
                record = {"x": field_value}

                self.assertIs(evaluate(f"x == {literal}", record), expected_equal)
                self.assertIs(evaluate(f"x != {literal}", record), not expected_equal)


class OrderingTests(unittest.TestCase):
    def test_numeric_ordering_below_at_and_above_the_literal(self) -> None:
        cases = (
            ("<", (True, False, False)),
            ("<=", (True, True, False)),
            (">", (False, False, True)),
            (">=", (False, True, True)),
        )

        for operator, expected_results in cases:
            with self.subTest(operator=operator):
                results = tuple(evaluate(f"x {operator} 10", {"x": number}) for number in (9.5, 10, 11))

                self.assertEqual(results, expected_results)

    def test_strings_are_ordered_lexicographically(self) -> None:
        self.assertTrue(evaluate("x < '9'", {"x": "10"}))
        self.assertFalse(evaluate("x > 'b'", {"x": "a"}))

    def test_missing_field_is_never_ordered(self) -> None:
        for operator in ("<", "<=", ">", ">="):
            with self.subTest(operator=operator):
                self.assertFalse(evaluate(f"x {operator} 1", {}))

    def test_missing_field_takes_priority_over_invalid_literal_type(self) -> None:
        self.assertFalse(evaluate("x < null", {}))

    def test_incompatible_operand_types_raise_evaluation_error(self) -> None:
        cases: tuple[tuple[object, str], ...] = (
            (None, "1"),
            (None, "null"),
            (True, "1"),
            (True, "false"),
            (1, "true"),
            (1, "null"),
            ("1", "1"),
            (1, "'1'"),
            ([1], "1"),
            ({"y": 1}, "1"),
        )

        for field_value, literal in cases:
            with self.subTest(field_value=field_value, literal=literal):
                with self.assertRaises(FilterEvaluationError):
                    evaluate(f"x < {literal}", {"x": field_value})

    def test_every_ordering_operator_rejects_invalid_types(self) -> None:
        for operator in ("<", "<=", ">", ">="):
            with self.subTest(operator=operator):
                with self.assertRaises(FilterEvaluationError):
                    evaluate(f"x {operator} 1", {"x": None})

    def test_evaluation_error_is_a_filter_error_with_a_message(self) -> None:
        with self.assertRaises(FilterError) as caught:
            evaluate("x < 1", {"x": None})

        self.assertIsInstance(caught.exception, FilterEvaluationError)
        self.assertTrue(caught.exception.message)


class MembershipTests(unittest.TestCase):
    def test_in_compares_elements_with_strict_equality(self) -> None:
        cases: tuple[tuple[object, str, bool], ...] = (
            (2, "[1, 2]", True),
            (3, "[1, 2]", False),
            (1, "[1.0]", True),
            (True, "[1, 1.0]", False),
            (0, "[false]", False),
            (None, "[null]", True),
            ([1], "[1]", False),
        )

        for field_value, list_literal, expected_result in cases:
            with self.subTest(field_value=field_value, list_literal=list_literal):
                self.assertIs(evaluate(f"x in {list_literal}", {"x": field_value}), expected_result)

    def test_missing_field_is_not_in_a_list_containing_null(self) -> None:
        self.assertFalse(evaluate("x in [null]", {}))


class ContainmentTests(unittest.TestCase):
    def test_string_field_contains_substring(self) -> None:
        self.assertTrue(evaluate("x contains 'ell'", {"x": "hello"}))
        self.assertFalse(evaluate("x contains 'elo'", {"x": "hello"}))

    def test_sequence_field_contains_strictly_equal_element(self) -> None:
        cases: tuple[tuple[object, str, bool], ...] = (
            (["a", "b"], "'b'", True),
            (("a", "b"), "'b'", True),
            (["abc"], "'b'", False),
            ([1], "1.0", True),
            ([True], "1", False),
            ((0,), "false", False),
            ([None], "null", True),
            ([], "null", False),
        )

        for field_value, literal, expected_result in cases:
            with self.subTest(field_value=field_value, literal=literal):
                self.assertIs(evaluate(f"x contains {literal}", {"x": field_value}), expected_result)

    def test_missing_field_contains_nothing(self) -> None:
        self.assertFalse(evaluate("x contains null", {}))

    def test_string_field_rejects_non_string_literal(self) -> None:
        for literal in ("1", "1.5", "true", "null"):
            with self.subTest(literal=literal):
                with self.assertRaises(FilterEvaluationError):
                    evaluate(f"x contains {literal}", {"x": "1 true null"})

    def test_non_container_field_raises_evaluation_error(self) -> None:
        for field_value in (1, 1.5, True, None, {"a": 1}):
            with self.subTest(field_value=field_value):
                with self.assertRaises(FilterEvaluationError):
                    evaluate("x contains 'a'", {"x": field_value})


class ShortCircuitTests(unittest.TestCase):
    def test_and_evaluates_right_operand_only_when_left_is_true(self) -> None:
        expression = "enabled == true AND invalid < 1"

        self.assertFalse(evaluate(expression, {"enabled": False, "invalid": None}))
        with self.assertRaises(FilterEvaluationError):
            evaluate(expression, {"enabled": True, "invalid": None})

    def test_or_evaluates_right_operand_only_when_left_is_false(self) -> None:
        expression = "enabled == true OR invalid < 1"

        self.assertTrue(evaluate(expression, {"enabled": True, "invalid": None}))
        with self.assertRaises(FilterEvaluationError):
            evaluate(expression, {"enabled": False, "invalid": None})

    def test_short_circuit_skips_a_whole_parenthesized_operand(self) -> None:
        expression = "enabled == true AND (invalid < 1 OR NOT invalid contains 'a')"

        self.assertFalse(evaluate(expression, {"enabled": False, "invalid": None}))

    def test_or_continues_after_a_short_circuited_and(self) -> None:
        expression = "enabled == true AND invalid < 1 OR fallback == true"

        self.assertTrue(evaluate(expression, {"enabled": False, "invalid": None, "fallback": True}))


if __name__ == "__main__":
    unittest.main()
