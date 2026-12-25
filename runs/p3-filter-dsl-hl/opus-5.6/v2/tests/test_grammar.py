import unittest

from filter_dsl import FilterError, FilterSyntaxError, compile_filter, evaluate

DEEP_INPUT_SIZE = 100_000


class PrecedenceTests(unittest.TestCase):
    def test_not_binds_tighter_than_and(self) -> None:
        # Grouping as NOT (a AND b) would give True.
        self.assertFalse(evaluate("NOT a == 1 AND b == 1", {"a": 0, "b": 0}))

    def test_not_binds_tighter_than_or(self) -> None:
        # Grouping as NOT (a OR b) would give False.
        self.assertTrue(evaluate("NOT a == 1 OR b == 1", {"a": 1, "b": 1}))

    def test_and_binds_tighter_than_preceding_or(self) -> None:
        # Grouping as (a OR b) AND c would give False.
        self.assertTrue(evaluate("a == 1 OR b == 1 AND c == 1", {"a": 1, "b": 1, "c": 0}))

    def test_and_binds_tighter_than_following_or(self) -> None:
        # Grouping as a AND (b OR c) would give False.
        self.assertTrue(evaluate("a == 1 AND b == 1 OR c == 1", {"a": 0, "b": 1, "c": 1}))


class AssociativityTests(unittest.TestCase):
    def test_and_chain_is_decided_by_leftmost_false_operand(self) -> None:
        record: dict[str, object] = {"a": 1, "b": 0, "invalid": None}

        self.assertFalse(evaluate("a == 1 AND b == 1 AND invalid < 1", record))

    def test_or_chain_is_decided_by_leftmost_true_operand(self) -> None:
        record: dict[str, object] = {"a": 0, "b": 1, "invalid": None}

        self.assertTrue(evaluate("a == 1 OR b == 1 OR invalid < 1", record))


class ParenthesesTests(unittest.TestCase):
    def test_parentheses_override_and_over_or(self) -> None:
        self.assertFalse(evaluate("(a == 1 OR b == 1) AND c == 1", {"a": 1, "b": 1, "c": 0}))

    def test_not_applies_to_whole_parenthesized_group(self) -> None:
        self.assertTrue(evaluate("NOT (a == 1 AND b == 1)", {"a": 0, "b": 0}))

    def test_nested_parentheses_group_from_the_inside_out(self) -> None:
        # Dropping either the inner or the outer group would give False.
        expression = "NOT ((a == 1 OR b == 1) AND c == 1)"

        self.assertTrue(evaluate(expression, {"a": 1, "b": 1, "c": 0}))


class ChainedNotTests(unittest.TestCase):
    def test_each_not_negates_the_rest_of_the_chain(self) -> None:
        cases = (
            ("NOT a == 1", False),
            ("NOT NOT a == 1", True),
            ("NOT NOT NOT a == 1", False),
        )

        for expression, expected_result in cases:
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, {"a": 1}), expected_result)


class ListLiteralTests(unittest.TestCase):
    def test_list_accepts_every_scalar_literal_kind(self) -> None:
        compiled = compile_filter("x in ['a', -1, 2.5, true, null]")

        for member in ("a", -1, 2.5, True, None):
            with self.subTest(member=member):
                self.assertTrue(compiled.matches({"x": member}))

    def test_empty_list_matches_nothing(self) -> None:
        self.assertFalse(evaluate("x in []", {"x": 1}))


class DeepInputTests(unittest.TestCase):
    def test_deeply_nested_parentheses_do_not_exhaust_recursion(self) -> None:
        compiled = compile_filter("(" * DEEP_INPUT_SIZE + "x == 1" + ")" * DEEP_INPUT_SIZE)

        self.assertTrue(compiled.matches({"x": 1}))

    def test_long_not_chain_does_not_exhaust_recursion(self) -> None:
        compiled = compile_filter("NOT " * DEEP_INPUT_SIZE + "x == 1")

        self.assertTrue(compiled.matches({"x": 1}))

    def test_long_and_chain_does_not_exhaust_recursion(self) -> None:
        compiled = compile_filter("x == 1 AND " * (DEEP_INPUT_SIZE - 1) + "last == 1")

        self.assertTrue(compiled.matches({"x": 1, "last": 1}))
        self.assertFalse(compiled.matches({"x": 1, "last": 0}))


class SyntaxErrorTests(unittest.TestCase):
    def assert_syntax_error_offsets(self, cases: tuple[tuple[str, int], ...]) -> None:
        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as caught:
                    compile_filter(expression)

                self.assertEqual(caught.exception.offset, expected_offset)

    def test_syntax_error_is_a_filter_error_with_a_message(self) -> None:
        with self.assertRaises(FilterError) as caught:
            evaluate("x ==", {"x": 1})

        self.assertIsInstance(caught.exception, FilterSyntaxError)
        self.assertTrue(caught.exception.message)

    def test_blank_input_is_reported_at_end_of_input(self) -> None:
        self.assert_syntax_error_offsets((("", 0), (" \t\n", 3)))

    def test_missing_operand_at_end_is_reported_at_input_length(self) -> None:
        self.assert_syntax_error_offsets(
            (
                ("x", 1),
                ("x.", 2),
                ("x ==", 4),
                ("x ==  ", 6),
                ("x in", 4),
                ("NOT", 3),
                ("x == 1 AND", 10),
                ("x == 1 OR ", 10),
            )
        )

    def test_missing_operand_is_reported_at_the_token_in_its_place(self) -> None:
        self.assert_syntax_error_offsets(
            (
                ("== 1", 0),
                ("AND x == 1", 0),
                ("x. == 1", 3),
                ("x == 1 AND OR y == 1", 11),
                ("(x ==)", 5),
                ("()", 1),
            )
        )

    def test_literal_is_rejected_as_left_operand(self) -> None:
        self.assert_syntax_error_offsets((("1 == x", 0),))

    def test_wrong_right_operand_kind_is_reported_at_the_operand(self) -> None:
        self.assert_syntax_error_offsets(
            (
                ("x == [1]", 5),
                ("x < [1]", 4),
                ("x contains [1]", 11),
                ("x == y", 5),
                ("x in 1", 5),
                ("x in [y]", 6),
                ("x in [[1]]", 6),
            )
        )

    def test_misplaced_list_separator_is_reported_at_the_offending_token(self) -> None:
        self.assert_syntax_error_offsets(
            (
                ("x in [1,]", 8),
                ("x in [,1]", 6),
                ("x in [1 2]", 8),
            )
        )

    def test_unclosed_bracket_is_reported_at_input_length(self) -> None:
        self.assert_syntax_error_offsets((("x in [", 6), ("x in [1", 7), ("x in [1, ", 9)))

    def test_unclosed_parenthesis_is_reported_at_input_length(self) -> None:
        self.assert_syntax_error_offsets((("(x == 1", 7), ("((x == 1) ", 10)))

    def test_trailing_token_is_reported_at_its_position(self) -> None:
        self.assert_syntax_error_offsets(
            (
                ("x == 1 y", 7),
                ("x == 1)", 6),
                ("x == 1 == 1", 7),
            )
        )


if __name__ == "__main__":
    unittest.main()
