"""Grammar: precedence, associativity, comparisons and syntax errors."""

import unittest

from filter_dsl import compile_filter, evaluate
from filter_dsl.nodes import And, Comparison, Not, Or
from filter_dsl.semantics import Operator

from tests.support import FilterTestCase


def field(name: str) -> Comparison:
    """A comparison ``name == true`` used as an opaque leaf in tree assertions."""
    return Comparison((name,), Operator.EQ, True)


class PrecedenceTest(FilterTestCase):
    def test_tree_shapes(self) -> None:
        a, b, c, d = field("a"), field("b"), field("c"), field("d")
        cases = [
            ("a == true OR b == true AND c == true", Or(a, And(b, c))),
            ("a == true AND b == true OR c == true", Or(And(a, b), c)),
            ("NOT a == true AND b == true", And(Not(a), b)),
            ("NOT a == true OR b == true", Or(Not(a), b)),
            ("a == true AND b == true AND c == true", And(And(a, b), c)),
            ("a == true OR b == true OR c == true", Or(Or(a, b), c)),
            (
                "a == true OR b == true AND c == true OR d == true",
                Or(Or(a, And(b, c)), d),
            ),
            ("NOT NOT a == true", Not(Not(a))),
            ("NOT NOT NOT a == true", Not(Not(Not(a)))),
            ("(a == true OR b == true) AND c == true", And(Or(a, b), c)),
            ("a == true AND (b == true OR c == true)", And(a, Or(b, c))),
            ("NOT (a == true OR b == true)", Not(Or(a, b))),
            ("((((a == true))))", a),
            ("(a == true AND (b == true OR (c == true AND d == true)))", And(a, Or(b, And(c, d)))),
            ("NOT (NOT (a == true))", Not(Not(a))),
        ]
        for expression, expected in cases:
            with self.subTest(expression=expression):
                self.assertEqual(compile_filter(expression).tree, expected)

    def test_precedence_changes_results(self) -> None:
        record = {"a": True, "b": False, "c": False}
        cases = [
            ("a == true OR b == true AND c == true", True),
            ("(a == true OR b == true) AND c == true", False),
            ("NOT a == true AND b == true", False),
            ("NOT (a == true AND b == true)", True),
            ("NOT NOT a == true", True),
            ("NOT NOT NOT a == true", False),
            ("b == true AND c == true OR a == true", True),
            ("b == true AND (c == true OR a == true)", False),
        ]
        for expression, expected in cases:
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, record), expected)


class ComparisonTest(FilterTestCase):
    def test_operators_and_paths(self) -> None:
        cases = [
            ("age == 1", ("age",), Operator.EQ, 1),
            ("age != 1", ("age",), Operator.NE, 1),
            ("age < 1", ("age",), Operator.LT, 1),
            ("age <= 1", ("age",), Operator.LE, 1),
            ("age > 1", ("age",), Operator.GT, 1),
            ("age >= 1", ("age",), Operator.GE, 1),
            ("name contains 'x'", ("name",), Operator.CONTAINS, "x"),
            ("user.profile.age >= 18", ("user", "profile", "age"), Operator.GE, 18),
            ("user . profile . age<18", ("user", "profile", "age"), Operator.LT, 18),
            ("x in []", ("x",), Operator.IN, ()),
            ("x in [ ]", ("x",), Operator.IN, ()),
            ("x in [1]", ("x",), Operator.IN, (1,)),
            ("x in ['a', 2, 3.5, false, null]", ("x",), Operator.IN, ("a", 2, 3.5, False, None)),
        ]
        for expression, path, op, operand in cases:
            with self.subTest(expression=expression):
                self.assertEqual(compile_filter(expression).tree, Comparison(path, op, operand))

    def test_empty_in_list_never_matches(self) -> None:
        self.assertFalse(evaluate("x in []", {"x": 1}))
        self.assertTrue(evaluate("NOT x in []", {"x": 1}))


class SyntaxErrorTest(FilterTestCase):
    def test_empty_input(self) -> None:
        self.assert_syntax_errors([("", 0), ("   ", 3), ("\n\t", 2)])

    def test_missing_operands(self) -> None:
        self.assert_syntax_errors(
            [
                ("x", 1),
                ("x ==", 4),
                ("== 1", 0),
                ("x 1", 2),
                ("x == 1 AND", 10),
                ("x == 1 OR ", 10),
                ("AND x == 1", 0),
                ("x == 1 AND OR y == 2", 11),
                ("NOT", 3),
                ("NOT NOT", 7),
                ("x == 1 AND NOT", 14),
                ("x.", 2),
                ("x..y == 1", 2),
                (".x == 1", 0),
                ("x == 1 AND (", 12),
                ("()", 1),
                ("x in", 4),
            ]
        )

    def test_wrong_operand_kinds(self) -> None:
        self.assert_syntax_errors(
            [
                ("x == [1]", 5),
                ("x != []", 5),
                ("x contains [1]", 11),
                ("x in 1", 5),
                ("x in 'a'", 5),
                ("x in null", 5),
                ("x == y", 5),
                ("x == (1)", 5),
                ("x in [y]", 6),
                ("x in [[1]]", 6),
                ("x in [1 2]", 8),
                ("1 == x", 0),
                ("'x' == 1", 0),
            ]
        )

    def test_list_punctuation_errors(self) -> None:
        self.assert_syntax_errors(
            [
                ("x in [1,]", 8),
                ("x in [,]", 6),
                ("x in [,1]", 6),
                ("x in [1,,2]", 8),
            ]
        )

    def test_unclosed_groups(self) -> None:
        self.assert_syntax_errors(
            [
                ("(x == 1", 7),
                ("((x == 1)", 9),
                ("(x == 1 AND (y == 2)", 20),
                ("x in [1", 7),
                ("x in [1, 2", 10),
                ("x in [", 6),
            ]
        )

    def test_trailing_tokens(self) -> None:
        self.assert_syntax_errors(
            [
                ("x == 1 y", 7),
                ("x == 1)", 6),
                ("(x == 1))", 8),
                ("x == 1 2", 7),
                ("x == 1 NOT y == 2", 7),
                ("x == 1 == 2", 7),
                ("x in [1] [2]", 9),
                ("x == 1 (y == 2)", 7),
            ]
        )


if __name__ == "__main__":
    unittest.main()
