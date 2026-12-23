"""Grammar behavior: precedence, nesting, operands, and syntax error offsets."""

import pickle
import unittest

from filter_dsl import FilterError, FilterSyntaxError, evaluate_filter

# Fields for building boolean expressions out of known operands.
BOOLEAN_RECORD: dict[str, object] = {"t": True, "f": False}
TRUE = "t == true"
FALSE = "f == true"


class PrecedenceTests(unittest.TestCase):
    def assert_results(self, cases: tuple[tuple[str, bool], ...]) -> None:
        for expression, expected_result in cases:
            with self.subTest(expression=expression):
                self.assertIs(evaluate_filter(expression, BOOLEAN_RECORD), expected_result)

    def test_and_binds_tighter_than_or(self) -> None:
        self.assert_results(
            (
                (f"{TRUE} OR {TRUE} AND {FALSE}", True),
                (f"{FALSE} AND {TRUE} OR {TRUE}", True),
                (f"({TRUE} OR {TRUE}) AND {FALSE}", False),
                (f"{FALSE} AND ({TRUE} OR {TRUE})", False),
            )
        )

    def test_not_binds_tighter_than_and_and_or(self) -> None:
        self.assert_results(
            (
                (f"NOT {FALSE} AND {FALSE}", False),
                (f"NOT ({FALSE} AND {FALSE})", True),
                (f"NOT {TRUE} OR {TRUE}", True),
                (f"NOT ({TRUE} OR {TRUE})", False),
                (f"{TRUE} AND NOT {FALSE}", True),
            )
        )

    def test_not_chains(self) -> None:
        self.assert_results(
            (
                (f"NOT {TRUE}", False),
                (f"NOT NOT {TRUE}", True),
                (f"NOT NOT NOT {TRUE}", False),
                (f"NOT (NOT {FALSE})", False),
            )
        )

    def test_operator_chains_combine_every_operand(self) -> None:
        self.assert_results(
            (
                (f"{TRUE} AND {TRUE} AND {TRUE}", True),
                (f"{TRUE} AND {TRUE} AND {FALSE}", False),
                (f"{FALSE} OR {FALSE} OR {TRUE}", True),
                (f"{FALSE} OR {FALSE} OR {FALSE}", False),
            )
        )

    def test_nested_parentheses(self) -> None:
        self.assert_results(
            (
                (f"((({TRUE})))", True),
                (f"(({FALSE} OR {TRUE}) AND ({TRUE} AND ({FALSE} OR {TRUE})))", True),
                (f"NOT (({FALSE} OR {TRUE}) AND NOT ({FALSE}))", False),
            )
        )


class OperandTests(unittest.TestCase):
    def test_dotted_path_allows_any_depth(self) -> None:
        record = {"a": {"b": {"c": {"d": 1}}}}

        self.assertTrue(evaluate_filter("a.b.c.d == 1", record))

    def test_in_list_accepts_every_scalar_kind(self) -> None:
        for field_value in ("s", 1, -2.5, True, None):
            with self.subTest(field_value=field_value):
                result = evaluate_filter("x in ['s', 1, -2.5, true, null]", {"x": field_value})

                self.assertTrue(result)

    def test_empty_in_list_matches_nothing(self) -> None:
        for expression in ("x in []", "x in [ ]"):
            with self.subTest(expression=expression):
                self.assertFalse(evaluate_filter(expression, {"x": 1}))


class LargeExpressionTests(unittest.TestCase):
    SIZE = 50_000

    def test_deeply_nested_parentheses(self) -> None:
        expression = "(" * self.SIZE + "x == 1" + ")" * self.SIZE

        self.assertTrue(evaluate_filter(expression, {"x": 1}))

    def test_long_not_chain(self) -> None:
        even_chain = "NOT " * self.SIZE + "x == 1"

        self.assertTrue(evaluate_filter(even_chain, {"x": 1}))
        self.assertFalse(evaluate_filter("NOT " + even_chain, {"x": 1}))

    def test_long_and_chain(self) -> None:
        matching_chain = " AND ".join(["x == 1"] * self.SIZE)

        self.assertTrue(evaluate_filter(matching_chain, {"x": 1}))
        self.assertFalse(evaluate_filter(matching_chain + " AND x == 2", {"x": 1}))


class SyntaxErrorPositionTests(unittest.TestCase):
    def assert_error_positions(self, cases: tuple[tuple[str, int], ...]) -> None:
        for expression, expected_position in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as caught:
                    evaluate_filter(expression, {})

                self.assertEqual(caught.exception.position, expected_position)

    def test_empty_input(self) -> None:
        self.assert_error_positions((("", 0), ("   ", 3), ("\t\r\n ", 4)))

    def test_missing_operand(self) -> None:
        self.assert_error_positions(
            (
                ("x", 1),
                ("x ==", 4),
                ("x ==  ", 6),
                ("x in", 4),
                ("x contains", 10),
                ("== 1", 0),
                ("NOT", 3),
                ("x == 1 AND", 10),
                ("x == 1 OR ", 10),
                ("AND x == 1", 0),
                ("x == 1 AND OR x == 2", 11),
                ("x == AND", 5),
                ("()", 1),
            )
        )

    def test_wrong_operand_kind(self) -> None:
        self.assert_error_positions(
            (
                ("x == [1]", 5),
                ("x < [1]", 4),
                ("x contains [1]", 11),
                ("x in 1", 5),
                ("x in 'abc'", 5),
                ("x in (1)", 5),
                ("x == y", 5),
                ("1 == x", 0),
                ("true == x", 0),
                ("x in [y]", 6),
                ("x in [[1]]", 6),
            )
        )

    def test_malformed_field_path(self) -> None:
        self.assert_error_positions(
            (
                (".x == 1", 0),
                ("x. == 1", 3),
                ("x..y == 1", 2),
                ("x.1 == 1", 2),
                ("x.", 2),
            )
        )

    def test_malformed_list(self) -> None:
        self.assert_error_positions(
            (
                ("x in [1,]", 8),
                ("x in [,1]", 6),
                ("x in [1 2]", 8),
                ("x in [1,,2]", 8),
            )
        )

    def test_unclosed_delimiter_points_at_end_of_input(self) -> None:
        self.assert_error_positions(
            (
                ("(x == 1", 7),
                ("((x == 1)", 9),
                ("(x == 1 ", 8),
                ("(", 1),
                ("x in [", 6),
                ("x in [1", 7),
                ("x in [1,", 8),
            )
        )

    def test_mismatched_delimiter_points_at_wrong_token(self) -> None:
        self.assert_error_positions((("(x == 1]", 7), ("x in [1)", 7)))

    def test_trailing_token(self) -> None:
        self.assert_error_positions(
            (
                ("x == 1)", 6),
                ("x == 1 2", 7),
                ("x == 1 y == 2", 7),
                ("x == 1 == 2", 7),
                ("x == 1 NOT x == 2", 7),
                ("x in [1] ]", 9),
                ("x == 1e5", 6),
                ("(x) == 1", 2),
            )
        )


class SyntaxErrorStructureTests(unittest.TestCase):
    def catch_syntax_error(self) -> FilterSyntaxError:
        with self.assertRaises(FilterSyntaxError) as caught:
            evaluate_filter("x == [1]", {})

        return caught.exception

    def test_error_is_a_filter_error_with_a_message(self) -> None:
        error = self.catch_syntax_error()

        self.assertIsInstance(error, FilterError)
        self.assertIsInstance(error.message, str)
        self.assertNotEqual(error.message, "")

    def test_error_survives_pickle_round_trip(self) -> None:
        error = self.catch_syntax_error()

        restored_error = pickle.loads(pickle.dumps(error))

        self.assertIs(type(restored_error), FilterSyntaxError)
        self.assertEqual(restored_error.message, error.message)
        self.assertEqual(restored_error.position, error.position)
        self.assertEqual(str(restored_error), str(error))


if __name__ == "__main__":
    unittest.main()
