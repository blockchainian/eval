import unittest
from collections.abc import Mapping
from types import MappingProxyType

from filter_dsl.errors import FilterEvaluationError
from filter_dsl.evaluator import evaluate_expression
from filter_dsl.nodes import And, Comparison, Expression, Not, Operator, Or, Scalar


def compare(path: str, operator: Operator, operand: Scalar | tuple[Scalar, ...]) -> Comparison:
    return Comparison(tuple(path.split(".")), operator, operand)


TRUE_NODE: Expression = compare("flag", Operator.EQ, True)
FALSE_NODE: Expression = compare("flag", Operator.EQ, False)
FAILING_NODE: Expression = compare("text", Operator.LT, 1)
LOGIC_RECORD: Mapping[str, object] = {"flag": True, "text": "abc"}


class FieldResolutionTest(unittest.TestCase):
    def test_top_level_field(self) -> None:
        self.assertTrue(evaluate_expression(compare("age", Operator.EQ, 30), {"age": 30}))

    def test_nested_field_across_mappings(self) -> None:
        record = {"user": {"profile": {"age": 30}}}

        self.assertTrue(evaluate_expression(compare("user.profile.age", Operator.EQ, 30), record))

    def test_nested_field_in_non_dict_mapping(self) -> None:
        record = MappingProxyType({"user": MappingProxyType({"name": "ann"})})

        self.assertTrue(evaluate_expression(compare("user.name", Operator.EQ, "ann"), record))

    def test_non_mapping_intermediate_is_missing(self) -> None:
        record = {"user": "ann"}

        self.assertFalse(evaluate_expression(compare("user.name", Operator.EQ, "ann"), record))
        self.assertTrue(evaluate_expression(compare("user.name", Operator.NE, "ann"), record))

    def test_list_intermediate_is_missing(self) -> None:
        record = {"user": [{"name": "ann"}]}

        self.assertFalse(evaluate_expression(compare("user.name", Operator.EQ, "ann"), record))

    def test_none_intermediate_is_missing(self) -> None:
        record = {"user": None}

        self.assertFalse(evaluate_expression(compare("user.name", Operator.EQ, None), record))
        self.assertTrue(evaluate_expression(compare("user.name", Operator.NE, None), record))

    def test_absent_nested_key_is_missing(self) -> None:
        record = {"user": {"profile": {}}}

        self.assertFalse(evaluate_expression(compare("user.profile.age", Operator.EQ, None), record))


class MissingVersusNullTest(unittest.TestCase):
    def test_missing_field_never_equals(self) -> None:
        for operand in (None, 0, "", False):
            with self.subTest(operand=operand):
                self.assertFalse(evaluate_expression(compare("x", Operator.EQ, operand), {}))

    def test_missing_field_always_not_equal(self) -> None:
        for operand in (None, 0, "", False):
            with self.subTest(operand=operand):
                self.assertTrue(evaluate_expression(compare("x", Operator.NE, operand), {}))

    def test_present_none_equals_null(self) -> None:
        self.assertTrue(evaluate_expression(compare("x", Operator.EQ, None), {"x": None}))
        self.assertFalse(evaluate_expression(compare("x", Operator.NE, None), {"x": None}))

    def test_present_none_differs_from_other_values(self) -> None:
        self.assertFalse(evaluate_expression(compare("x", Operator.EQ, 0), {"x": None}))
        self.assertTrue(evaluate_expression(compare("x", Operator.NE, ""), {"x": None}))

    def test_missing_field_is_false_for_ordering_in_and_contains(self) -> None:
        cases = [
            compare("x", Operator.LT, 1),
            compare("x", Operator.LE, 1),
            compare("x", Operator.GT, 1),
            compare("x", Operator.GE, 1),
            compare("x", Operator.IN, (None, 1)),
            compare("x", Operator.CONTAINS, "a"),
        ]

        for node in cases:
            with self.subTest(operator=node.operator):
                self.assertFalse(evaluate_expression(node, {}))


class StrictEqualityTest(unittest.TestCase):
    def test_bool_never_equals_number(self) -> None:
        cases = [(True, 1), (False, 0), (True, 1.0), (False, 0.0), (1, True), (0, False)]

        for value, operand in cases:
            with self.subTest(value=value, operand=operand):
                self.assertFalse(evaluate_expression(compare("x", Operator.EQ, operand), {"x": value}))
                self.assertTrue(evaluate_expression(compare("x", Operator.NE, operand), {"x": value}))

    def test_bool_equals_same_bool(self) -> None:
        self.assertTrue(evaluate_expression(compare("x", Operator.EQ, True), {"x": True}))
        self.assertTrue(evaluate_expression(compare("x", Operator.EQ, False), {"x": False}))
        self.assertTrue(evaluate_expression(compare("x", Operator.NE, False), {"x": True}))

    def test_int_equals_float(self) -> None:
        self.assertTrue(evaluate_expression(compare("x", Operator.EQ, 1.0), {"x": 1}))
        self.assertTrue(evaluate_expression(compare("x", Operator.EQ, 1), {"x": 1.0}))
        self.assertFalse(evaluate_expression(compare("x", Operator.NE, 1.0), {"x": 1}))

    def test_strings(self) -> None:
        self.assertTrue(evaluate_expression(compare("x", Operator.EQ, "a"), {"x": "a"}))
        self.assertFalse(evaluate_expression(compare("x", Operator.EQ, "1"), {"x": 1}))

    def test_non_scalar_field_compares_unequal(self) -> None:
        self.assertFalse(evaluate_expression(compare("x", Operator.EQ, 1), {"x": [1]}))
        self.assertTrue(evaluate_expression(compare("x", Operator.NE, None), {"x": {}}))


class OrderingTest(unittest.TestCase):
    def test_numeric_ordering(self) -> None:
        cases = [
            (Operator.LT, 5, 10, True),
            (Operator.LT, 10, 10, False),
            (Operator.LE, 10, 10, True),
            (Operator.GT, 10.5, 10, True),
            (Operator.GE, 10, 10.0, True),
            (Operator.GE, -1, 0, False),
        ]

        for operator, value, operand, expected in cases:
            with self.subTest(operator=operator, value=value, operand=operand):
                self.assertIs(evaluate_expression(compare("x", operator, operand), {"x": value}), expected)

    def test_string_ordering(self) -> None:
        cases = [
            (Operator.LT, "apple", "banana", True),
            (Operator.LE, "b", "b", True),
            (Operator.GT, "b", "a", True),
            (Operator.GE, "a", "b", False),
        ]

        for operator, value, operand, expected in cases:
            with self.subTest(operator=operator, value=value, operand=operand):
                self.assertIs(evaluate_expression(compare("x", operator, operand), {"x": value}), expected)

    def test_invalid_types_raise(self) -> None:
        cases = [
            (True, 1),
            (1, True),
            (False, False),
            (None, 1),
            (1, None),
            (None, None),
            ("a", 1),
            (1, "a"),
            ([1], 1),
            ({"a": 1}, "a"),
        ]

        for operator in (Operator.LT, Operator.LE, Operator.GT, Operator.GE):
            for value, operand in cases:
                with self.subTest(operator=operator, value=value, operand=operand):
                    with self.assertRaises(FilterEvaluationError):
                        evaluate_expression(compare("x", operator, operand), {"x": value})

    def test_error_message_names_both_types(self) -> None:
        with self.assertRaises(FilterEvaluationError) as caught:
            evaluate_expression(compare("x", Operator.LT, 1), {"x": "a"})

        self.assertIn("str", caught.exception.message)
        self.assertIn("int", caught.exception.message)


class MembershipTest(unittest.TestCase):
    def test_value_in_list(self) -> None:
        self.assertTrue(evaluate_expression(compare("x", Operator.IN, (1, 2, 3)), {"x": 2}))
        self.assertTrue(evaluate_expression(compare("x", Operator.IN, ("a", "b")), {"x": "b"}))

    def test_value_not_in_list(self) -> None:
        self.assertFalse(evaluate_expression(compare("x", Operator.IN, (1, 2, 3)), {"x": 4}))

    def test_empty_list(self) -> None:
        self.assertFalse(evaluate_expression(compare("x", Operator.IN, ()), {"x": 1}))

    def test_strict_bool_equality(self) -> None:
        self.assertFalse(evaluate_expression(compare("x", Operator.IN, (1, 2)), {"x": True}))
        self.assertFalse(evaluate_expression(compare("x", Operator.IN, (True,)), {"x": 1}))
        self.assertFalse(evaluate_expression(compare("x", Operator.IN, (False,)), {"x": 0}))
        self.assertTrue(evaluate_expression(compare("x", Operator.IN, (1, True)), {"x": True}))

    def test_int_matches_float(self) -> None:
        self.assertTrue(evaluate_expression(compare("x", Operator.IN, (1.0,)), {"x": 1}))

    def test_present_none_matches_null(self) -> None:
        self.assertTrue(evaluate_expression(compare("x", Operator.IN, (None,)), {"x": None}))

    def test_missing_field_does_not_match_null(self) -> None:
        self.assertFalse(evaluate_expression(compare("x", Operator.IN, (None,)), {}))


class ContainmentTest(unittest.TestCase):
    def test_substring(self) -> None:
        self.assertTrue(evaluate_expression(compare("x", Operator.CONTAINS, "ell"), {"x": "hello"}))
        self.assertTrue(evaluate_expression(compare("x", Operator.CONTAINS, ""), {"x": "hello"}))
        self.assertFalse(evaluate_expression(compare("x", Operator.CONTAINS, "xyz"), {"x": "hello"}))

    def test_string_with_non_string_operand_raises(self) -> None:
        for operand in (1, 1.5, True, None):
            with self.subTest(operand=operand):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_expression(compare("x", Operator.CONTAINS, operand), {"x": "hello"})

    def test_list_and_tuple_elements(self) -> None:
        for value in (["a", 1, None], ("a", 1, None)):
            with self.subTest(value=value):
                self.assertTrue(evaluate_expression(compare("x", Operator.CONTAINS, "a"), {"x": value}))
                self.assertTrue(evaluate_expression(compare("x", Operator.CONTAINS, 1.0), {"x": value}))
                self.assertTrue(evaluate_expression(compare("x", Operator.CONTAINS, None), {"x": value}))
                self.assertFalse(evaluate_expression(compare("x", Operator.CONTAINS, "b"), {"x": value}))

    def test_list_uses_strict_bool_equality(self) -> None:
        self.assertFalse(evaluate_expression(compare("x", Operator.CONTAINS, True), {"x": [1, 2]}))
        self.assertFalse(evaluate_expression(compare("x", Operator.CONTAINS, 0), {"x": [False]}))
        self.assertTrue(evaluate_expression(compare("x", Operator.CONTAINS, False), {"x": [0, False]}))

    def test_empty_list(self) -> None:
        self.assertFalse(evaluate_expression(compare("x", Operator.CONTAINS, 1), {"x": []}))

    def test_invalid_field_types_raise(self) -> None:
        for value in (1, 1.5, True, None, {"a": 1}, {"a"}):
            with self.subTest(value=value):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_expression(compare("x", Operator.CONTAINS, "a"), {"x": value})

    def test_error_message_names_both_types(self) -> None:
        with self.assertRaises(FilterEvaluationError) as caught:
            evaluate_expression(compare("x", Operator.CONTAINS, 1), {"x": "abc"})

        self.assertIn("str", caught.exception.message)
        self.assertIn("int", caught.exception.message)


class BooleanLogicTest(unittest.TestCase):
    def test_failing_node_raises_on_its_own(self) -> None:
        with self.assertRaises(FilterEvaluationError):
            evaluate_expression(FAILING_NODE, LOGIC_RECORD)

    def test_not(self) -> None:
        self.assertFalse(evaluate_expression(Not(TRUE_NODE), LOGIC_RECORD))
        self.assertTrue(evaluate_expression(Not(FALSE_NODE), LOGIC_RECORD))
        self.assertTrue(evaluate_expression(Not(Not(TRUE_NODE)), LOGIC_RECORD))

    def test_and_truth_table(self) -> None:
        cases = [
            (TRUE_NODE, TRUE_NODE, True),
            (TRUE_NODE, FALSE_NODE, False),
            (FALSE_NODE, TRUE_NODE, False),
            (FALSE_NODE, FALSE_NODE, False),
        ]

        for left, right, expected in cases:
            with self.subTest(left=left, right=right):
                self.assertIs(evaluate_expression(And(left, right), LOGIC_RECORD), expected)

    def test_or_truth_table(self) -> None:
        cases = [
            (TRUE_NODE, TRUE_NODE, True),
            (TRUE_NODE, FALSE_NODE, True),
            (FALSE_NODE, TRUE_NODE, True),
            (FALSE_NODE, FALSE_NODE, False),
        ]

        for left, right, expected in cases:
            with self.subTest(left=left, right=right):
                self.assertIs(evaluate_expression(Or(left, right), LOGIC_RECORD), expected)

    def test_and_short_circuits_right_error(self) -> None:
        self.assertFalse(evaluate_expression(And(FALSE_NODE, FAILING_NODE), LOGIC_RECORD))

    def test_and_evaluates_right_when_left_true(self) -> None:
        with self.assertRaises(FilterEvaluationError):
            evaluate_expression(And(TRUE_NODE, FAILING_NODE), LOGIC_RECORD)

    def test_or_short_circuits_right_error(self) -> None:
        self.assertTrue(evaluate_expression(Or(TRUE_NODE, FAILING_NODE), LOGIC_RECORD))

    def test_or_evaluates_right_when_left_false(self) -> None:
        with self.assertRaises(FilterEvaluationError):
            evaluate_expression(Or(FALSE_NODE, FAILING_NODE), LOGIC_RECORD)

    def test_nested_short_circuit(self) -> None:
        expression = Or(And(FALSE_NODE, FAILING_NODE), Not(FALSE_NODE))

        self.assertTrue(evaluate_expression(expression, LOGIC_RECORD))


if __name__ == "__main__":
    unittest.main()
