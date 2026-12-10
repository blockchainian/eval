"""Grammar, precedence and syntax errors of the filter DSL."""

import itertools
import unittest

from filter_dsl import FilterEvaluationError, FilterSyntaxError, compile_filter, evaluate


class TestPrecedence(unittest.TestCase):
    def test_not_binds_tighter_than_and(self) -> None:
        # (NOT a == 1) AND b == 1 is False; NOT (a == 1 AND b == 1) would be True.
        self.assertFalse(evaluate("NOT a == 1 AND b == 1", {"a": 2, "b": 2}))
        self.assertTrue(evaluate("NOT a == 1 AND b == 1", {"a": 2, "b": 1}))

    def test_not_binds_tighter_than_or(self) -> None:
        # (NOT a == 1) OR b == 1 is True; NOT (a == 1 OR b == 1) would be False.
        self.assertTrue(evaluate("NOT a == 1 OR b == 1", {"a": 1, "b": 1}))

    def test_and_binds_tighter_than_or(self) -> None:
        # a OR (b AND c) is True; (a OR b) AND c would be False.
        self.assertTrue(evaluate("a == 1 OR b == 1 AND c == 1", {"a": 1, "b": 0, "c": 0}))

        # (a AND b) OR c is True; a AND (b OR c) would be False.
        self.assertTrue(evaluate("a == 1 AND b == 1 OR c == 1", {"a": 0, "b": 0, "c": 1}))

    def test_parentheses_override_precedence(self) -> None:
        self.assertFalse(evaluate("(a == 1 OR b == 1) AND c == 1", {"a": 1, "b": 0, "c": 0}))
        self.assertFalse(evaluate("a == 1 AND (b == 1 OR c == 1)", {"a": 0, "b": 0, "c": 1}))
        self.assertTrue(evaluate("NOT (a == 1 AND b == 1)", {"a": 2, "b": 2}))
        self.assertFalse(evaluate("NOT (a == 1 OR b == 1)", {"a": 1, "b": 1}))

    def test_mixed_chain_matches_explicit_grouping_for_every_input(self) -> None:
        expression = "a == 1 OR NOT b == 1 AND c == 1 OR d == 1"
        grouped = "(a == 1 OR ((NOT b == 1) AND c == 1)) OR d == 1"

        for values in itertools.product([0, 1], repeat=4):
            record = dict(zip("abcd", values))
            with self.subTest(record=record):
                self.assertIs(evaluate(expression, record), evaluate(grouped, record))


class TestAssociativity(unittest.TestCase):
    def test_and_chain_groups_left(self) -> None:
        expression = "a == 1 AND b == 1 AND c == 1"
        grouped = "(a == 1 AND b == 1) AND c == 1"

        for values in itertools.product([0, 1], repeat=3):
            record = dict(zip("abc", values))
            with self.subTest(record=record):
                self.assertIs(evaluate(expression, record), evaluate(grouped, record))
                self.assertIs(evaluate(expression, record), all(values))

    def test_or_chain_groups_left(self) -> None:
        expression = "a == 1 OR b == 1 OR c == 1"
        grouped = "(a == 1 OR b == 1) OR c == 1"

        for values in itertools.product([0, 1], repeat=3):
            record = dict(zip("abc", values))
            with self.subTest(record=record):
                self.assertIs(evaluate(expression, record), evaluate(grouped, record))
                self.assertIs(evaluate(expression, record), any(values))

    def test_chains_evaluate_operands_left_to_right(self) -> None:
        record = {"x": 1, "flag": True}

        self.assertFalse(evaluate("x == 2 AND flag > 1 AND flag > 1", record))
        self.assertTrue(evaluate("x == 1 OR flag > 1 OR flag > 1", record))

        with self.assertRaises(FilterEvaluationError):
            evaluate("x == 1 AND x == 1 AND flag > 1", record)

        with self.assertRaises(FilterEvaluationError):
            evaluate("x == 2 OR x == 2 OR flag > 1", record)


class TestParentheses(unittest.TestCase):
    def test_nested_parentheses(self) -> None:
        record = {"a": 1, "b": 0, "c": 0}
        cases = [
            ("(a == 1)", True),
            ("((a == 1))", True),
            ("(((a == 1)))", True),
            ("((a == 1) AND (b == 0))", True),
            ("(((a == 1 OR b == 1)) AND (NOT (c == 1)))", True),
            ("((a == 1 AND (b == 1 OR (c == 1))))", False),
        ]

        for expression, expected in cases:
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, record), expected)


class TestNot(unittest.TestCase):
    def test_chained_not(self) -> None:
        record = {"x": 1}
        cases = [
            ("NOT x == 1", False),
            ("NOT NOT x == 1", True),
            ("NOT NOT NOT x == 1", False),
            ("NOT NOT NOT NOT x == 1", True),
            ("not NOT x == 1", True),
            ("NOT (NOT x == 1)", True),
            ("NOT NOT (x == 1)", True),
        ]

        for expression, expected in cases:
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, record), expected)


class TestFieldPaths(unittest.TestCase):
    def test_dotted_paths(self) -> None:
        record = {"user": {"profile": {"age": 30, "name": "ann"}}, "a": {"b": 1}}
        cases = [
            "user.profile.age >= 18",
            'user.profile.name == "ann"',
            "a.b == 1",
            "a . b == 1",
            "a .b == 1",
            "a. b == 1",
        ]

        for expression in cases:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, record))


class TestInLists(unittest.TestCase):
    def test_empty_list_matches_nothing(self) -> None:
        cases = ["x in []", "x IN [ ]", "x in [\n]"]

        for expression in cases:
            with self.subTest(expression=expression):
                self.assertFalse(evaluate(expression, {"x": 1}))

    def test_non_empty_lists(self) -> None:
        cases = [
            ("x in [1]", 1, True),
            ("x in [1, 2, 3]", 3, True),
            ("x in [1, 2, 3]", 4, False),
            ("x in [1,2,3]", 2, True),
            ('x in ["a", \'b\']', "b", True),
            ('x in [1, "a", true, null, 2.5, -3]', 2.5, True),
            ('x in [1, "a", true, null, 2.5, -3]', None, True),
            ('x in [1, "a", true, null, 2.5, -3]', -3, True),
            ('x in [1, "a", true, null, 2.5, -3]', "b", False),
        ]

        for expression, value, expected in cases:
            with self.subTest(expression=expression, value=value):
                self.assertIs(evaluate(expression, {"x": value}), expected)

    def test_scalar_operators_accept_every_literal_kind(self) -> None:
        cases = [
            ('x == "s"', {"x": "s"}),
            ("x == 1", {"x": 1}),
            ("x == 1.5", {"x": 1.5}),
            ("x == true", {"x": True}),
            ("x == null", {"x": None}),
            ("x contains null", {"x": [None]}),
            ("x contains true", {"x": [True]}),
        ]

        for expression, record in cases:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, record))


class TestSyntaxErrors(unittest.TestCase):
    def assert_positions(self, cases: list[tuple[str, int]]) -> None:
        for expression, position in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as context:
                    compile_filter(expression)

                self.assertEqual(context.exception.position, position)

    def test_empty_input(self) -> None:
        self.assert_positions([
            ("", 0),
            ("   ", 3),
            ("\t\n\r ", 4),
        ])

    def test_missing_operands(self) -> None:
        self.assert_positions([
            ("x", 1),
            ("a AND", 2),
            ("x AND y == 1", 2),
            ("x ==", 4),
            ("x == ", 5),
            ("== 1", 0),
            ("x 1", 2),
            ("x == y", 5),
            ("x == AND", 5),
            ("x == 1 AND", 10),
            ("x == 1 OR", 9),
            ("x == 1 OR ", 10),
            ("NOT", 3),
            ("NOT NOT", 7),
            ("AND x == 1", 0),
            ("OR x == 1", 0),
            ("x == 1 AND AND y == 1", 11),
            ("x == 1 OR OR y == 1", 10),
            ("x == 1 AND OR y == 1", 11),
            ("x in", 4),
            ("x contains", 10),
            ("x == 1 AND ()", 12),
            ("()", 1),
        ])

    def test_wrong_operand_kinds(self) -> None:
        self.assert_positions([
            ("x == [1]", 5),
            ("x != []", 5),
            ("x < [1, 2]", 4),
            ("x contains [1]", 11),
            ("x in 1", 5),
            ('x in "a"', 5),
            ("x in null", 5),
            ("x in true", 5),
            ("x in [[1]]", 6),
            ("x in [y]", 6),
        ])

    def test_list_errors(self) -> None:
        self.assert_positions([
            ("x in [1,]", 8),
            ("x in [1, 2,]", 11),
            ("x in [,]", 6),
            ("x in [,1]", 6),
            ("x in [1 2]", 8),
            ("x in [1,,2]", 8),
        ])

    def test_unclosed_parentheses_and_brackets(self) -> None:
        self.assert_positions([
            ("(x == 1", 7),
            ("((x == 1)", 9),
            ("(x == 1 AND (y == 2)", 20),
            ("(", 1),
            ("x in [1, 2", 10),
            ("x in [", 6),
            ("x in [1", 7),
            ("x in [1,", 8),
        ])

    def test_trailing_tokens(self) -> None:
        self.assert_positions([
            ("x == 1 y", 7),
            ("x == 1 2", 7),
            ("x == 1)", 6),
            ("x == 1 (", 7),
            ("(x == 1) (y == 2)", 9),
            ("x == 1 == 2", 7),
            ("x == 1 NOT y == 2", 7),
            ("x in [1] [2]", 9),
            ("x == 1 ]", 7),
        ])

    def test_invalid_field_paths(self) -> None:
        self.assert_positions([
            ("a.and == 1", 2),
            ("true == 1", 0),
            ("null == 1", 0),
            ("a.null.b == 1", 2),
            ("a.IN == 1", 2),
            ("contains == 1", 0),
            ("1 == 1", 0),
            ('"a" == x', 0),
            ("[1] == x", 0),
            ("a. == 1", 3),
            ("a..b == 1", 2),
            (".a == 1", 0),
            ("a.b. == 1", 5),
        ])


if __name__ == "__main__":
    unittest.main()
