"""Evaluation semantics of the filter DSL, exercised through the public evaluate()."""

import unittest
from types import MappingProxyType

from filter_dsl import FilterError, FilterEvaluationError, evaluate

ORDERING_OPERATORS = ("<", "<=", ">", ">=")
ALL_OPERATORS_WITH_LITERAL = (
    ("==", "1"),
    ("!=", "1"),
    ("<", "1"),
    ("<=", "1"),
    (">", "1"),
    (">=", "1"),
    ("in", "[1, 2]"),
    ("contains", "'a'"),
)


class EvaluationErrorAssertions(unittest.TestCase):
    """Shared assertion for runtime type errors."""

    def assertEvaluationError(self, source, record):
        with self.assertRaises(FilterEvaluationError) as context:
            evaluate(source, record)

        error = context.exception
        self.assertIsInstance(error, FilterError)
        self.assertIsInstance(error.message, str)
        self.assertTrue(error.message)


class TestFieldResolution(unittest.TestCase):
    def test_top_level_field(self):
        self.assertTrue(evaluate("x == 1", {"x": 1}))

    def test_nested_field(self):
        record = {"user": {"profile": {"age": 30}}}

        self.assertTrue(evaluate("user.profile.age == 30", record))
        self.assertFalse(evaluate("user.profile.age == 31", record))

    def test_missing_nested_key(self):
        record = {"user": {"profile": {}}}

        self.assertFalse(evaluate("user.profile.age == 30", record))
        self.assertTrue(evaluate("user.profile.age != 30", record))

    def test_missing_top_level_key(self):
        self.assertFalse(evaluate("user.profile.age == 30", {}))

    def test_non_mapping_intermediate_is_missing(self):
        intermediates = (5, [1, 2], ["profile"], "profile", None, True, (1,))
        for intermediate in intermediates:
            with self.subTest(intermediate=intermediate):
                record = {"user": intermediate}

                self.assertFalse(evaluate("user.profile == null", record))
                self.assertTrue(evaluate("user.profile != null", record))
                self.assertFalse(evaluate("user.profile < 1", record))
                self.assertFalse(evaluate("user.profile contains 'p'", record))

    def test_non_mapping_value_at_leaf_is_present(self):
        record = {"user": [1, 2]}

        self.assertFalse(evaluate("user == 1", record))
        self.assertTrue(evaluate("user contains 1", record))

    def test_mapping_proxy_as_record(self):
        record = MappingProxyType({"x": 1, "user": {"age": 30}})

        self.assertTrue(evaluate("x == 1", record))
        self.assertTrue(evaluate("user.age >= 30", record))
        self.assertFalse(evaluate("missing == 1", record))

    def test_mapping_proxy_as_intermediate(self):
        record = {"user": MappingProxyType({"profile": MappingProxyType({"age": 30})})}

        self.assertTrue(evaluate("user.profile.age == 30", record))
        self.assertFalse(evaluate("user.profile.name == 'a'", record))

    def test_mapping_valued_leaf_is_present(self):
        record = {"user": {"age": 30}}

        self.assertFalse(evaluate("user == null", record))
        self.assertTrue(evaluate("user != null", record))


class TestMissingVersusNull(unittest.TestCase):
    def test_present_none_equals_null(self):
        self.assertTrue(evaluate("x == null", {"x": None}))

    def test_present_none_not_unequal_to_null(self):
        self.assertFalse(evaluate("x != null", {"x": None}))

    def test_missing_not_equal_to_null(self):
        self.assertFalse(evaluate("x == null", {}))

    def test_missing_unequal_to_null(self):
        self.assertTrue(evaluate("x != null", {}))

    def test_present_none_versus_other_literals(self):
        self.assertFalse(evaluate("x == 0", {"x": None}))
        self.assertFalse(evaluate("x == false", {"x": None}))
        self.assertFalse(evaluate("x == ''", {"x": None}))
        self.assertTrue(evaluate("x != 0", {"x": None}))

    def test_present_value_versus_null(self):
        self.assertFalse(evaluate("x == null", {"x": 0}))
        self.assertTrue(evaluate("x != null", {"x": 0}))


class TestMissingField(unittest.TestCase):
    def test_only_not_equal_is_true(self):
        for operator, literal in ALL_OPERATORS_WITH_LITERAL:
            with self.subTest(operator=operator):
                expected = operator == "!="

                self.assertIs(evaluate(f"x {operator} {literal}", {}), expected)

    def test_missing_with_various_literals(self):
        literals = ("null", "true", "false", "0", "1.5", "'s'")
        for literal in literals:
            with self.subTest(literal=literal):
                self.assertFalse(evaluate(f"x == {literal}", {}))
                self.assertTrue(evaluate(f"x != {literal}", {}))

    def test_missing_ordering_does_not_raise_for_bad_literal(self):
        for operator in ORDERING_OPERATORS:
            for literal in ("null", "true", "'s'"):
                with self.subTest(operator=operator, literal=literal):
                    self.assertFalse(evaluate(f"x {operator} {literal}", {}))

    def test_missing_in_empty_list(self):
        self.assertFalse(evaluate("x in []", {}))

    def test_missing_contains_non_string_literal(self):
        self.assertFalse(evaluate("x contains 1", {}))


class TestStrictEquality(unittest.TestCase):
    def test_true_not_equal_to_one(self):
        self.assertFalse(evaluate("x == 1", {"x": True}))
        self.assertTrue(evaluate("x != 1", {"x": True}))

    def test_false_not_equal_to_zero(self):
        self.assertFalse(evaluate("x == 0", {"x": False}))
        self.assertTrue(evaluate("x != 0", {"x": False}))

    def test_true_not_equal_to_one_point_zero(self):
        self.assertFalse(evaluate("x == 1.0", {"x": True}))
        self.assertTrue(evaluate("x != 1.0", {"x": True}))

    def test_int_field_not_equal_to_bool_literal(self):
        self.assertFalse(evaluate("x == true", {"x": 1}))
        self.assertFalse(evaluate("x == false", {"x": 0}))
        self.assertFalse(evaluate("x == true", {"x": 1.0}))
        self.assertTrue(evaluate("x != false", {"x": 0}))

    def test_bool_equals_bool(self):
        self.assertTrue(evaluate("x == true", {"x": True}))
        self.assertTrue(evaluate("x == false", {"x": False}))
        self.assertFalse(evaluate("x == true", {"x": False}))
        self.assertTrue(evaluate("x != true", {"x": False}))

    def test_int_equals_float(self):
        self.assertTrue(evaluate("x == 1.0", {"x": 1}))
        self.assertTrue(evaluate("x == 1", {"x": 1.0}))
        self.assertFalse(evaluate("x != 1.0", {"x": 1}))

    def test_negative_and_fractional_numbers(self):
        self.assertTrue(evaluate("x == -7", {"x": -7}))
        self.assertTrue(evaluate("x == -0.5", {"x": -0.5}))

    def test_string_equality(self):
        self.assertTrue(evaluate("x == 'abc'", {"x": "abc"}))
        self.assertFalse(evaluate("x == 'ABC'", {"x": "abc"}))
        self.assertFalse(evaluate("x == '1'", {"x": 1}))

    def test_non_scalar_field_value_is_unequal(self):
        self.assertFalse(evaluate("x == 1", {"x": [1]}))
        self.assertTrue(evaluate("x != 1", {"x": {"a": 1}}))


class TestOrdering(EvaluationErrorAssertions):
    def test_numeric_ordering(self):
        cases = (
            ("x < 5", 4, True),
            ("x < 5", 5, False),
            ("x <= 5", 5, True),
            ("x <= 5", 6, False),
            ("x > 5", 6, True),
            ("x > 5", 5, False),
            ("x >= 5", 5, True),
            ("x >= 5", 4, False),
            ("x < 1.5", 1, True),
            ("x >= 2", 2.0, True),
            ("x > -1", -0.5, True),
        )
        for source, value, expected in cases:
            with self.subTest(source=source, value=value):
                self.assertIs(evaluate(source, {"x": value}), expected)

    def test_string_ordering(self):
        cases = (
            ("x < 'b'", "a", True),
            ("x < 'b'", "b", False),
            ("x <= 'b'", "b", True),
            ("x <= 'b'", "c", False),
            ("x > 'b'", "c", True),
            ("x > 'b'", "b", False),
            ("x >= 'b'", "b", True),
            ("x >= 'b'", "a", False),
            ("x < 'b'", "abc", True),
        )
        for source, value, expected in cases:
            with self.subTest(source=source, value=value):
                self.assertIs(evaluate(source, {"x": value}), expected)

    def test_invalid_field_types_raise(self):
        invalid_values = (True, False, None, [1], {"a": 1}, (1,))
        for value in invalid_values:
            for operator in ORDERING_OPERATORS:
                with self.subTest(value=value, operator=operator):
                    self.assertEvaluationError(f"x {operator} 1", {"x": value})

    def test_string_field_against_number_raises(self):
        for operator in ORDERING_OPERATORS:
            with self.subTest(operator=operator):
                self.assertEvaluationError(f"x {operator} 1", {"x": "a"})

    def test_number_field_against_string_raises(self):
        for operator in ORDERING_OPERATORS:
            with self.subTest(operator=operator):
                self.assertEvaluationError(f"x {operator} 'a'", {"x": 1})

    def test_bool_literal_raises(self):
        for value in (1, 1.0, True, "a"):
            for operator in ORDERING_OPERATORS:
                with self.subTest(value=value, operator=operator):
                    self.assertEvaluationError(f"x {operator} true", {"x": value})

    def test_null_literal_raises(self):
        for value in (1, "a", None):
            for operator in ORDERING_OPERATORS:
                with self.subTest(value=value, operator=operator):
                    self.assertEvaluationError(f"x {operator} null", {"x": value})


class TestIn(unittest.TestCase):
    def test_value_in_list(self):
        self.assertTrue(evaluate("x in [1, 2, 3]", {"x": 2}))
        self.assertFalse(evaluate("x in [1, 2, 3]", {"x": 4}))

    def test_string_in_list(self):
        self.assertTrue(evaluate("x in ['a', 'b']", {"x": "b"}))
        self.assertFalse(evaluate("x in ['a', 'b']", {"x": "c"}))

    def test_true_not_in_one(self):
        self.assertFalse(evaluate("x in [1]", {"x": True}))

    def test_false_not_in_zero(self):
        self.assertFalse(evaluate("x in [0, 0.0]", {"x": False}))

    def test_one_not_in_true(self):
        self.assertFalse(evaluate("x in [true]", {"x": 1}))

    def test_bool_in_bool_list(self):
        self.assertTrue(evaluate("x in [false, true]", {"x": True}))

    def test_int_in_float_list(self):
        self.assertTrue(evaluate("x in [1.0]", {"x": 1}))
        self.assertTrue(evaluate("x in [1]", {"x": 1.0}))

    def test_empty_list_is_false(self):
        self.assertFalse(evaluate("x in []", {"x": 1}))
        self.assertFalse(evaluate("x in []", {"x": None}))

    def test_null_in_null_list(self):
        self.assertTrue(evaluate("x in [null]", {"x": None}))
        self.assertTrue(evaluate("x in [1, null]", {"x": None}))

    def test_none_not_in_list_without_null(self):
        self.assertFalse(evaluate("x in [0, false, '']", {"x": None}))

    def test_mixed_list(self):
        self.assertTrue(evaluate("x in [1, 'a', true, null]", {"x": "a"}))

    def test_non_scalar_field_not_in_list(self):
        self.assertFalse(evaluate("x in [1, 2]", {"x": [1, 2]}))


class TestContains(EvaluationErrorAssertions):
    def test_string_substring(self):
        self.assertTrue(evaluate("x contains 'ell'", {"x": "hello"}))
        self.assertTrue(evaluate("x contains 'hello'", {"x": "hello"}))
        self.assertTrue(evaluate("x contains ''", {"x": "hello"}))
        self.assertFalse(evaluate("x contains 'xyz'", {"x": "hello"}))
        self.assertFalse(evaluate("x contains 'H'", {"x": "hello"}))

    def test_empty_string_field(self):
        self.assertTrue(evaluate("x contains ''", {"x": ""}))
        self.assertFalse(evaluate("x contains 'a'", {"x": ""}))

    def test_string_with_non_string_literal_raises(self):
        for literal in ("1", "1.5", "true", "null"):
            with self.subTest(literal=literal):
                self.assertEvaluationError(f"x contains {literal}", {"x": "1.5 true null"})

    def test_list_element_match(self):
        self.assertTrue(evaluate("x contains 2", {"x": [1, 2, 3]}))
        self.assertFalse(evaluate("x contains 4", {"x": [1, 2, 3]}))
        self.assertTrue(evaluate("x contains 'b'", {"x": ["a", "b"]}))

    def test_list_does_not_match_substrings(self):
        self.assertFalse(evaluate("x contains 'b'", {"x": ["abc"]}))

    def test_tuple_element_match(self):
        self.assertTrue(evaluate("x contains 'b'", {"x": ("a", "b")}))
        self.assertFalse(evaluate("x contains 'c'", {"x": ("a", "b")}))

    def test_list_strict_equality(self):
        self.assertFalse(evaluate("x contains 1", {"x": [True]}))
        self.assertFalse(evaluate("x contains true", {"x": [1]}))
        self.assertFalse(evaluate("x contains 0", {"x": (False,)}))
        self.assertTrue(evaluate("x contains 1.0", {"x": [1]}))
        self.assertTrue(evaluate("x contains true", {"x": [1, True]}))

    def test_list_contains_null(self):
        self.assertTrue(evaluate("x contains null", {"x": [1, None]}))
        self.assertFalse(evaluate("x contains null", {"x": [0, False]}))

    def test_empty_list(self):
        self.assertFalse(evaluate("x contains 1", {"x": []}))
        self.assertFalse(evaluate("x contains 1", {"x": ()}))

    def test_invalid_field_types_raise(self):
        invalid_values = (1, 1.5, True, False, None, {"a": 1}, MappingProxyType({"a": 1}))
        for value in invalid_values:
            with self.subTest(value=value):
                self.assertEvaluationError("x contains 'a'", {"x": value})


class TestNot(unittest.TestCase):
    def test_negates(self):
        self.assertFalse(evaluate("NOT x == 1", {"x": 1}))
        self.assertTrue(evaluate("NOT x == 1", {"x": 2}))

    def test_double_negation(self):
        self.assertTrue(evaluate("NOT NOT x == 1", {"x": 1}))

    def test_negates_missing(self):
        self.assertTrue(evaluate("NOT x == 1", {}))
        self.assertFalse(evaluate("NOT x != 1", {}))

    def test_propagates_evaluation_error(self):
        with self.assertRaises(FilterEvaluationError):
            evaluate("NOT x < 1", {"x": "a"})


class TestShortCircuit(EvaluationErrorAssertions):
    FAILING = "bad < 1"
    RECORD = {"x": 1, "bad": "a"}

    def test_and_truth_table(self):
        record = {"x": 1}
        self.assertTrue(evaluate("x == 1 AND x != 2", record))
        self.assertFalse(evaluate("x == 1 AND x == 2", record))
        self.assertFalse(evaluate("x == 2 AND x == 1", record))
        self.assertFalse(evaluate("x == 2 AND x == 3", record))

    def test_or_truth_table(self):
        record = {"x": 1}
        self.assertTrue(evaluate("x == 1 OR x == 2", record))
        self.assertTrue(evaluate("x == 2 OR x == 1", record))
        self.assertTrue(evaluate("x == 1 OR x == 1", record))
        self.assertFalse(evaluate("x == 2 OR x == 3", record))

    def test_and_skips_right_when_left_false(self):
        self.assertFalse(evaluate(f"x == 2 AND {self.FAILING}", self.RECORD))

    def test_or_skips_right_when_left_true(self):
        self.assertTrue(evaluate(f"x == 1 OR {self.FAILING}", self.RECORD))

    def test_and_evaluates_right_when_left_true(self):
        self.assertEvaluationError(f"x == 1 AND {self.FAILING}", self.RECORD)

    def test_or_evaluates_right_when_left_false(self):
        self.assertEvaluationError(f"x == 2 OR {self.FAILING}", self.RECORD)

    def test_left_error_is_not_skipped(self):
        self.assertEvaluationError(f"{self.FAILING} AND x == 2", self.RECORD)
        self.assertEvaluationError(f"{self.FAILING} OR x == 1", self.RECORD)

    def test_skips_contains_error(self):
        record = {"x": 1, "n": 5}

        self.assertFalse(evaluate("x == 2 AND n contains 'a'", record))
        self.assertTrue(evaluate("x == 1 OR n contains 'a'", record))

    def test_skips_nested_right_operand(self):
        source = f"x == 1 OR (x == 1 AND {self.FAILING})"

        self.assertTrue(evaluate(source, self.RECORD))

    def test_chained_and_stops_at_first_false(self):
        source = f"x == 1 AND x == 2 AND {self.FAILING}"

        self.assertFalse(evaluate(source, self.RECORD))

    def test_chained_or_stops_at_first_true(self):
        source = f"x == 2 OR x == 1 OR {self.FAILING}"

        self.assertTrue(evaluate(source, self.RECORD))

    def test_missing_left_short_circuits_and(self):
        self.assertFalse(evaluate(f"absent == 1 AND {self.FAILING}", self.RECORD))

    def test_not_left_short_circuits_or(self):
        self.assertTrue(evaluate(f"NOT x == 2 OR {self.FAILING}", self.RECORD))


if __name__ == "__main__":
    unittest.main()
