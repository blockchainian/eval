"""Tests for the recursive-descent parser of the filter DSL."""

import unittest

from filter_dsl.errors import FilterSyntaxError
from filter_dsl.nodes import And, Comparison, Not, Operator, Or
from filter_dsl.parser import parse


def compare(name: str, value: int = 1) -> Comparison:
    return Comparison((name,), Operator.EQ, value)


A = compare("a", 1)
B = compare("b", 2)
C = compare("c", 3)
D = compare("d", 4)


class ComparisonTest(unittest.TestCase):
    def test_parses_every_scalar_operator(self) -> None:
        cases: list[tuple[str, Operator]] = [
            ("==", Operator.EQ),
            ("!=", Operator.NE),
            ("<", Operator.LT),
            ("<=", Operator.LE),
            (">", Operator.GT),
            (">=", Operator.GE),
            ("contains", Operator.CONTAINS),
        ]
        for spelling, operator in cases:
            with self.subTest(spelling=spelling):
                self.assertEqual(parse(f"x {spelling} 1"), Comparison(("x",), operator, 1))

    def test_parses_every_scalar_kind(self) -> None:
        cases: list[tuple[str, object]] = [
            ('"hi"', "hi"),
            ("'it\\'s'", "it's"),
            ("42", 42),
            ("-7", -7),
            ("3.14", 3.14),
            ("-0.5", -0.5),
            ("true", True),
            ("FALSE", False),
            ("Null", None),
        ]
        for literal, value in cases:
            with self.subTest(literal=literal):
                self.assertEqual(parse(f"x == {literal}"), Comparison(("x",), Operator.EQ, value))

    def test_keeps_int_and_float_types(self) -> None:
        integer = parse("x == 1")
        floating = parse("x == 1.0")

        assert isinstance(integer, Comparison) and isinstance(floating, Comparison)
        self.assertIs(type(integer.operand), int)
        self.assertIs(type(floating.operand), float)

    def test_accepts_case_insensitive_keyword_operators(self) -> None:
        self.assertEqual(parse("x CONTAINS 'a'"), Comparison(("x",), Operator.CONTAINS, "a"))
        self.assertEqual(parse("x In [1]"), Comparison(("x",), Operator.IN, (1,)))

    def test_ignores_surrounding_whitespace(self) -> None:
        self.assertEqual(parse(" \t\na==1\r\n "), A)


class FieldPathTest(unittest.TestCase):
    def test_parses_single_identifier(self) -> None:
        self.assertEqual(parse("_name == 1"), Comparison(("_name",), Operator.EQ, 1))

    def test_parses_dotted_path(self) -> None:
        self.assertEqual(
            parse("user.profile.age >= 18"),
            Comparison(("user", "profile", "age"), Operator.GE, 18),
        )

    def test_allows_whitespace_around_dots(self) -> None:
        self.assertEqual(parse("a . b == 1"), Comparison(("a", "b"), Operator.EQ, 1))


class InListTest(unittest.TestCase):
    def test_parses_empty_list(self) -> None:
        self.assertEqual(parse("x in []"), Comparison(("x",), Operator.IN, ()))

    def test_parses_single_element_list(self) -> None:
        self.assertEqual(parse("x in [1]"), Comparison(("x",), Operator.IN, (1,)))

    def test_parses_mixed_scalar_list(self) -> None:
        self.assertEqual(
            parse("tags.kind IN ['a', 2, -3.5, true, false, null]"),
            Comparison(("tags", "kind"), Operator.IN, ("a", 2, -3.5, True, False, None)),
        )


class PrecedenceTest(unittest.TestCase):
    def test_and_binds_tighter_than_or_on_the_right(self) -> None:
        self.assertEqual(parse("a == 1 OR b == 2 AND c == 3"), Or(A, And(B, C)))

    def test_and_binds_tighter_than_or_on_the_left(self) -> None:
        self.assertEqual(parse("a == 1 AND b == 2 OR c == 3"), Or(And(A, B), C))

    def test_not_binds_tighter_than_and(self) -> None:
        self.assertEqual(parse("NOT a == 1 AND b == 2"), And(Not(A), B))

    def test_not_binds_tighter_than_or(self) -> None:
        self.assertEqual(parse("a == 1 OR NOT b == 2"), Or(A, Not(B)))

    def test_mixed_chain(self) -> None:
        self.assertEqual(
            parse("a == 1 AND NOT b == 2 OR c == 3 AND d == 4"),
            Or(And(A, Not(B)), And(C, D)),
        )

    def test_keywords_are_case_insensitive(self) -> None:
        self.assertEqual(parse("not a == 1 and b == 2 Or c == 3"), Or(And(Not(A), B), C))


class AssociativityTest(unittest.TestCase):
    def test_and_is_left_associative(self) -> None:
        self.assertEqual(parse("a == 1 AND b == 2 AND c == 3"), And(And(A, B), C))

    def test_or_is_left_associative(self) -> None:
        self.assertEqual(parse("a == 1 OR b == 2 OR c == 3"), Or(Or(A, B), C))

    def test_long_and_chain_nests_to_the_left(self) -> None:
        self.assertEqual(
            parse("a == 1 AND b == 2 AND c == 3 AND d == 4"),
            And(And(And(A, B), C), D),
        )


class ParenthesesTest(unittest.TestCase):
    def test_overrides_precedence(self) -> None:
        self.assertEqual(parse("(a == 1 OR b == 2) AND c == 3"), And(Or(A, B), C))

    def test_overrides_associativity(self) -> None:
        self.assertEqual(parse("a == 1 OR (b == 2 OR c == 3)"), Or(A, Or(B, C)))

    def test_redundant_nesting_is_transparent(self) -> None:
        self.assertEqual(parse("(((a == 1)))"), A)

    def test_nested_groups(self) -> None:
        self.assertEqual(
            parse("((a == 1 OR b == 2) AND (c == 3 OR d == 4))"),
            And(Or(A, B), Or(C, D)),
        )

    def test_not_applies_to_group(self) -> None:
        self.assertEqual(parse("NOT (a == 1 OR b == 2)"), Not(Or(A, B)))


class NotChainTest(unittest.TestCase):
    def test_double_not(self) -> None:
        self.assertEqual(parse("NOT NOT a == 1"), Not(Not(A)))

    def test_triple_not(self) -> None:
        self.assertEqual(parse("not NOT Not a == 1"), Not(Not(Not(A))))

    def test_not_chain_inside_and(self) -> None:
        self.assertEqual(parse("NOT NOT a == 1 AND b == 2"), And(Not(Not(A)), B))


class SyntaxErrorPositionTest(unittest.TestCase):
    def assert_error_at(self, source: str, position: int) -> None:
        with self.assertRaises(FilterSyntaxError) as context:
            parse(source)

        self.assertEqual(context.exception.position, position)

    def test_reports_exact_positions(self) -> None:
        cases: list[tuple[str, int]] = [
            ("", 0),
            ("   ", 3),
            ("x ==", 4),
            ("AND x == 1", 0),
            ("x == 1 AND", 10),
            ("x == 1 OR", 9),
            ("NOT", 3),
            ("x", 1),
            ("x == [1]", 5),
            ("x in 1", 5),
            ("x in 'a'", 5),
            ("x in [1,]", 8),
            ("x in [,]", 6),
            ("x in [1 2]", 8),
            ("x in [[1]]", 6),
            ("(x == 1", 7),
            ("((x == 1)", 9),
            ("()", 1),
            ("x in [1, 2", 10),
            ("x == 1 y", 7),
            ("x == 1)", 6),
            ("in == 1", 0),
            ("true == 1", 0),
            ("x.in == 1", 2),
            ("x. == 1", 3),
            ("x.", 2),
            (".x == 1", 0),
            ("1 == x", 0),
            ("x y", 2),
            ("x == y", 5),
            ("x == 1 AND AND y == 2", 11),
            ("x == 1 NOT y == 2", 7),
        ]
        for source, position in cases:
            with self.subTest(source=source):
                self.assert_error_at(source, position)


if __name__ == "__main__":
    unittest.main()
