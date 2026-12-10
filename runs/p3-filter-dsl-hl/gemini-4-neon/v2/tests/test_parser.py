"""Unit tests for the query filter DSL parser and AST structure."""

from __future__ import annotations

import unittest

from filter_dsl import FilterError, FilterSyntaxError
from filter_dsl.parser import (
    ComparisonExpr,
    InExpr,
    LogicalExpr,
    NotExpr,
    parse_expression,
)


class TestPrecedenceAndAssociativity(unittest.TestCase):
    """Tests for operator precedence, associativity, grouping, and chained NOT."""

    def test_enforce_not_and_or_precedence(self) -> None:
        ast = parse_expression("NOT a == 1 AND b == 2 OR c == 3")

        expected = LogicalExpr(
            "OR",
            LogicalExpr(
                "AND",
                NotExpr(ComparisonExpr(("a",), "==", 1)),
                ComparisonExpr(("b",), "==", 2),
            ),
            ComparisonExpr(("c",), "==", 3),
        )
        self.assertEqual(ast, expected)

    def test_parse_and_left_associatively(self) -> None:
        ast = parse_expression("a == 1 AND b == 2 AND c == 3")

        expected = LogicalExpr(
            "AND",
            LogicalExpr(
                "AND",
                ComparisonExpr(("a",), "==", 1),
                ComparisonExpr(("b",), "==", 2),
            ),
            ComparisonExpr(("c",), "==", 3),
        )
        self.assertEqual(ast, expected)

    def test_parse_or_left_associatively(self) -> None:
        ast = parse_expression("a == 1 OR b == 2 OR c == 3")

        expected = LogicalExpr(
            "OR",
            LogicalExpr(
                "OR",
                ComparisonExpr(("a",), "==", 1),
                ComparisonExpr(("b",), "==", 2),
            ),
            ComparisonExpr(("c",), "==", 3),
        )
        self.assertEqual(ast, expected)

    def test_parse_nested_parentheses_overriding_precedence(self) -> None:
        ast = parse_expression("NOT ((a == 1 OR b == 2) AND c == 3)")

        expected = NotExpr(
            LogicalExpr(
                "AND",
                LogicalExpr(
                    "OR",
                    ComparisonExpr(("a",), "==", 1),
                    ComparisonExpr(("b",), "==", 2),
                ),
                ComparisonExpr(("c",), "==", 3),
            )
        )
        self.assertEqual(ast, expected)

    def test_parse_chained_not(self) -> None:
        ast = parse_expression("NOT NOT a == 1")

        expected = NotExpr(NotExpr(ComparisonExpr(("a",), "==", 1)))
        self.assertEqual(ast, expected)


class TestFieldPathsAndLists(unittest.TestCase):
    """Tests for dotted field paths and IN literal lists."""

    def test_parse_dotted_field_paths(self) -> None:
        ast = parse_expression("user.profile.age >= 21")

        self.assertEqual(
            ast,
            ComparisonExpr(("user", "profile", "age"), ">=", 21),
        )

    def test_parse_empty_and_non_empty_in_lists(self) -> None:
        empty_ast = parse_expression("tag in []")
        self.assertEqual(empty_ast, InExpr(("tag",), ()))

        non_empty_ast = parse_expression("x IN [1, -2.5, 'a', true, false, null]")
        self.assertEqual(
            non_empty_ast,
            InExpr(("x",), (1, -2.5, "a", True, False, None)),
        )


class TestSyntaxErrors(unittest.TestCase):
    """Tests for syntax error reporting with exact 0-based character offsets."""

    def test_reject_empty_and_whitespace_only_input(self) -> None:
        for source, expected_pos in [("", 0), ("   \t\n", 5)]:
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    parse_expression(source)

                self.assertIsInstance(ctx.exception, FilterError)
                self.assertEqual(ctx.exception.position, expected_pos)

    def test_reject_missing_operands(self) -> None:
        cases = [
            ("a ==", 4),
            ("a == 1 AND", 10),
            ("NOT", 3),
            ("a", 1),
            ("a.", 2),
            ("a..b == 1", 2),
        ]
        for source, expected_pos in cases:
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    parse_expression(source)

                self.assertEqual(ctx.exception.position, expected_pos)

    def test_reject_wrong_operand_kinds(self) -> None:
        cases = [
            ("x == [1]", 5),
            ("x in 1", 5),
            ("x contains [1]", 11),
            ("x == y", 5),
        ]
        for source, expected_pos in cases:
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    parse_expression(source)

                self.assertEqual(ctx.exception.position, expected_pos)

    def test_reject_trailing_comma_and_malformed_lists(self) -> None:
        cases = [
            ("x in [1,]", 8),
            ("x in [1, 2", 10),
            ("x in [1 2]", 8),
            ("x in [,]", 6),
        ]
        for source, expected_pos in cases:
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    parse_expression(source)

                self.assertEqual(ctx.exception.position, expected_pos)

    def test_reject_unclosed_parentheses_and_trailing_tokens(self) -> None:
        cases = [
            ("(a == 1", 7),
            ("()", 1),
            ("a == 1 b == 2", 7),
            ("a == 1)", 6),
        ]
        for source, expected_pos in cases:
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    parse_expression(source)

                self.assertEqual(ctx.exception.position, expected_pos)

    def test_reject_reserved_keywords_as_field_identifiers(self) -> None:
        cases = [
            ("true == true", 0),
            ("null == null", 0),
            ("user.and == 1", 5),
            ("user.in == 1", 5),
            ("user.null == 1", 5),
        ]
        for source, expected_pos in cases:
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    parse_expression(source)

                self.assertEqual(ctx.exception.position, expected_pos)


if __name__ == "__main__":
    unittest.main()
