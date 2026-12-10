from __future__ import annotations

import unittest

from filter_dsl.ast_nodes import (
    AndExpr,
    ComparisonExpr,
    NotExpr,
    OrExpr,
)
from filter_dsl.errors import FilterSyntaxError
from filter_dsl.parser import parse_filter


class TestComparisonsAndPaths(unittest.TestCase):
    def test_parses_single_and_dotted_field_paths(self) -> None:
        expr = parse_filter("user.profile.age >= 21")

        self.assertEqual(
            expr,
            ComparisonExpr(path=("user", "profile", "age"), op=">=", value=21),
        )

    def test_parses_all_scalar_comparison_operators(self) -> None:
        cases = [
            ("a == 1", "==", 1),
            ("a != 2", "!=", 2),
            ("a < 3", "<", 3),
            ("a <= 4", "<=", 4),
            ("a > 5", ">", 5),
            ("a >= 6", ">=", 6),
            ("a contains 'sub'", "contains", "sub"),
        ]

        for source, expected_op, expected_value in cases:
            with self.subTest(source=source):
                expr = parse_filter(source)
                self.assertEqual(
                    expr,
                    ComparisonExpr(path=("a",), op=expected_op, value=expected_value),
                )

    def test_parses_all_scalar_literal_types(self) -> None:
        cases = [
            ('s == "hello"', "hello"),
            ("i == -42", -42),
            ("f == -3.5", -3.5),
            ("b1 == true", True),
            ("b2 == false", False),
            ("n == null", None),
        ]

        for source, expected_value in cases:
            with self.subTest(source=source):
                expr = parse_filter(source)
                self.assertIsInstance(expr, ComparisonExpr)
                assert isinstance(expr, ComparisonExpr)
                self.assertEqual(expr.value, expected_value)
                self.assertIs(type(expr.value), type(expected_value))

    def test_parses_case_insensitive_keywords(self) -> None:
        expr = parse_filter("nOt a CoNtAiNs 'x' aNd b In [TRUE, False, NULL] oR c == 1")

        expected = OrExpr(
            left=AndExpr(
                left=NotExpr(
                    operand=ComparisonExpr(path=("a",), op="contains", value="x"),
                ),
                right=ComparisonExpr(
                    path=("b",),
                    op="in",
                    value=(True, False, None),
                ),
            ),
            right=ComparisonExpr(path=("c",), op="==", value=1),
        )
        self.assertEqual(expr, expected)


class TestInLists(unittest.TestCase):
    def test_parses_empty_list(self) -> None:
        expr = parse_filter("status in []")

        self.assertEqual(
            expr,
            ComparisonExpr(path=("status",), op="in", value=()),
        )

    def test_parses_single_element_list(self) -> None:
        expr = parse_filter("status in ['active']")

        self.assertEqual(
            expr,
            ComparisonExpr(path=("status",), op="in", value=("active",)),
        )

    def test_parses_mixed_scalar_list(self) -> None:
        expr = parse_filter('val in [1, -2.5, "ok", true, false, null]')

        self.assertEqual(
            expr,
            ComparisonExpr(
                path=("val",),
                op="in",
                value=(1, -2.5, "ok", True, False, None),
            ),
        )


class TestPrecedenceAndAssociativity(unittest.TestCase):
    def test_and_binds_tighter_than_or(self) -> None:
        expr = parse_filter("a == 1 OR b == 2 AND c == 3")

        expected = OrExpr(
            left=ComparisonExpr(path=("a",), op="==", value=1),
            right=AndExpr(
                left=ComparisonExpr(path=("b",), op="==", value=2),
                right=ComparisonExpr(path=("c",), op="==", value=3),
            ),
        )
        self.assertEqual(expr, expected)

    def test_and_before_or_precedence(self) -> None:
        expr = parse_filter("a == 1 AND b == 2 OR c == 3")

        expected = OrExpr(
            left=AndExpr(
                left=ComparisonExpr(path=("a",), op="==", value=1),
                right=ComparisonExpr(path=("b",), op="==", value=2),
            ),
            right=ComparisonExpr(path=("c",), op="==", value=3),
        )
        self.assertEqual(expr, expected)

    def test_not_binds_tighter_than_and_and_or(self) -> None:
        expr = parse_filter("NOT a == 1 AND NOT b == 2 OR c == 3")

        expected = OrExpr(
            left=AndExpr(
                left=NotExpr(operand=ComparisonExpr(path=("a",), op="==", value=1)),
                right=NotExpr(operand=ComparisonExpr(path=("b",), op="==", value=2)),
            ),
            right=ComparisonExpr(path=("c",), op="==", value=3),
        )
        self.assertEqual(expr, expected)

    def test_and_is_left_associative(self) -> None:
        expr = parse_filter("a == 1 AND b == 2 AND c == 3")

        expected = AndExpr(
            left=AndExpr(
                left=ComparisonExpr(path=("a",), op="==", value=1),
                right=ComparisonExpr(path=("b",), op="==", value=2),
            ),
            right=ComparisonExpr(path=("c",), op="==", value=3),
        )
        self.assertEqual(expr, expected)

    def test_or_is_left_associative(self) -> None:
        expr = parse_filter("a == 1 OR b == 2 OR c == 3")

        expected = OrExpr(
            left=OrExpr(
                left=ComparisonExpr(path=("a",), op="==", value=1),
                right=ComparisonExpr(path=("b",), op="==", value=2),
            ),
            right=ComparisonExpr(path=("c",), op="==", value=3),
        )
        self.assertEqual(expr, expected)


class TestParenthesesAndChainedNot(unittest.TestCase):
    def test_parentheses_override_precedence(self) -> None:
        expr = parse_filter("(a == 1 OR b == 2) AND c == 3")

        expected = AndExpr(
            left=OrExpr(
                left=ComparisonExpr(path=("a",), op="==", value=1),
                right=ComparisonExpr(path=("b",), op="==", value=2),
            ),
            right=ComparisonExpr(path=("c",), op="==", value=3),
        )
        self.assertEqual(expr, expected)

    def test_nested_parentheses(self) -> None:
        expr = parse_filter("(((a == 1)))")

        self.assertEqual(expr, ComparisonExpr(path=("a",), op="==", value=1))

    def test_chained_not_is_right_recursive(self) -> None:
        expr = parse_filter("NOT NOT a == 1")

        expected = NotExpr(
            operand=NotExpr(
                operand=ComparisonExpr(path=("a",), op="==", value=1),
            ),
        )
        self.assertEqual(expr, expected)

    def test_not_applied_to_parenthesized_expression(self) -> None:
        expr = parse_filter("NOT (a == 1 OR b == 2)")

        expected = NotExpr(
            operand=OrExpr(
                left=ComparisonExpr(path=("a",), op="==", value=1),
                right=ComparisonExpr(path=("b",), op="==", value=2),
            ),
        )
        self.assertEqual(expr, expected)


class TestSyntaxErrorOffsets(unittest.TestCase):
    def assert_syntax_error(self, source: str, expected_offset: int) -> None:
        with self.assertRaises(FilterSyntaxError) as ctx:
            parse_filter(source)

        self.assertEqual(ctx.exception.offset, expected_offset)

    def test_empty_and_whitespace_only_inputs(self) -> None:
        self.assert_syntax_error("", 0)
        self.assert_syntax_error("   \t\n", 5)

    def test_missing_operands(self) -> None:
        cases = [
            ("x ==", 4),
            ("x in", 4),
            ("x contains ", 11),
            ("a == 1 AND", 10),
            ("a == 1 OR ", 10),
            ("NOT", 3),
            ("NOT NOT ", 8),
            ("AND a == 1", 0),
            ("OR a == 1", 0),
            ("a == 1 AND OR b == 2", 11),
        ]

        for source, offset in cases:
            with self.subTest(source=source):
                self.assert_syntax_error(source, offset)

    def test_wrong_operand_kinds(self) -> None:
        cases = [
            ("x == [1]", 5),
            ("x contains [1]", 11),
            ("x == y", 5),
            ("x in 1", 5),
            ("x in 'a'", 5),
            ("x in (1)", 5),
            ("x in [foo]", 6),
            ("x in [[1]]", 6),
        ]

        for source, offset in cases:
            with self.subTest(source=source):
                self.assert_syntax_error(source, offset)

    def test_list_syntax_errors(self) -> None:
        cases = [
            ("x in [1,]", 8),
            ("x in [,1]", 6),
            ("x in [1 2]", 8),
            ("x in [1, 2", 10),
            ("x in [", 6),
        ]

        for source, offset in cases:
            with self.subTest(source=source):
                self.assert_syntax_error(source, offset)

    def test_parentheses_and_trailing_token_errors(self) -> None:
        cases = [
            ("(a == 1", 7),
            ("()", 1),
            ("(a == 1 b == 2)", 8),
            ("a == 1)", 6),
            ("a == 1 b == 2", 7),
            ("a == 1 2", 7),
        ]

        for source, offset in cases:
            with self.subTest(source=source):
                self.assert_syntax_error(source, offset)

    def test_field_path_and_operator_errors(self) -> None:
        cases = [
            ("true == 1", 0),
            ("in == 1", 0),
            ("null == 1", 0),
            ("user.and == 1", 5),
            ("user.true == 1", 5),
            ("user. == 1", 6),
            ("user.", 5),
            ("user..age == 1", 5),
            (".age == 1", 0),
            ("user.age", 8),
            ("user.age 1", 9),
        ]

        for source, offset in cases:
            with self.subTest(source=source):
                self.assert_syntax_error(source, offset)


if __name__ == "__main__":
    unittest.main()
