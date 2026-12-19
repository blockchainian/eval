from __future__ import annotations

import unittest

from filter_dsl import FilterSyntaxError
from filter_dsl.nodes import (
    ComparisonExpr,
    InExpr,
    LogicalExpr,
    LogicalOp,
    NotExpr,
    ScalarOp,
)
from filter_dsl.parser import parse_expression


class TestParserGrammarAndPrecedence(unittest.TestCase):
    def test_precedence_not_over_and_over_or(self) -> None:
        expr = parse_expression("a == 1 OR NOT b == 2 AND c == 3")
        expected = LogicalExpr(
            LogicalOp.OR,
            ComparisonExpr(("a",), ScalarOp.EQ, 1),
            LogicalExpr(
                LogicalOp.AND,
                NotExpr(ComparisonExpr(("b",), ScalarOp.EQ, 2)),
                ComparisonExpr(("c",), ScalarOp.EQ, 3),
            ),
        )
        self.assertEqual(expr, expected)

    def test_left_associativity_of_and_and_or(self) -> None:
        and_expr = parse_expression("a == 1 AND b == 2 AND c == 3")
        expected_and = LogicalExpr(
            LogicalOp.AND,
            LogicalExpr(
                LogicalOp.AND,
                ComparisonExpr(("a",), ScalarOp.EQ, 1),
                ComparisonExpr(("b",), ScalarOp.EQ, 2),
            ),
            ComparisonExpr(("c",), ScalarOp.EQ, 3),
        )
        self.assertEqual(and_expr, expected_and)

        or_expr = parse_expression("a == 1 OR b == 2 OR c == 3")
        expected_or = LogicalExpr(
            LogicalOp.OR,
            LogicalExpr(
                LogicalOp.OR,
                ComparisonExpr(("a",), ScalarOp.EQ, 1),
                ComparisonExpr(("b",), ScalarOp.EQ, 2),
            ),
            ComparisonExpr(("c",), ScalarOp.EQ, 3),
        )
        self.assertEqual(or_expr, expected_or)

    def test_nested_parentheses_and_chained_not(self) -> None:
        expr = parse_expression("NOT NOT ((a == 1 OR b == 2) AND NOT (c < 3))")
        expected = NotExpr(
            NotExpr(
                LogicalExpr(
                    LogicalOp.AND,
                    LogicalExpr(
                        LogicalOp.OR,
                        ComparisonExpr(("a",), ScalarOp.EQ, 1),
                        ComparisonExpr(("b",), ScalarOp.EQ, 2),
                    ),
                    NotExpr(ComparisonExpr(("c",), ScalarOp.LT, 3)),
                )
            )
        )
        self.assertEqual(expr, expected)

    def test_dotted_field_paths(self) -> None:
        expr = parse_expression("user.profile.age >= 18")
        self.assertEqual(
            expr,
            ComparisonExpr(("user", "profile", "age"), ScalarOp.GE, 18),
        )

    def test_in_lists_empty_and_non_empty(self) -> None:
        empty_expr = parse_expression("tag in []")
        self.assertEqual(empty_expr, InExpr(("tag",), ()))

        mixed_expr = parse_expression('val IN [1, -2.5, "x", true, false, null]')
        self.assertEqual(
            mixed_expr,
            InExpr(("val",), (1, -2.5, "x", True, False, None)),
        )


class TestParserSyntaxErrors(unittest.TestCase):
    def assert_syntax_error(self, source: str, expected_pos: int) -> None:
        with self.assertRaises(FilterSyntaxError) as ctx:
            parse_expression(source)
        self.assertEqual(ctx.exception.position, expected_pos)

    def test_empty_and_whitespace_only(self) -> None:
        self.assert_syntax_error("", 0)
        self.assert_syntax_error("   \t\n", 5)

    def test_missing_operands_and_operators(self) -> None:
        self.assert_syntax_error("x", 1)
        self.assert_syntax_error("user.name", 9)
        self.assert_syntax_error("x ==", 4)
        self.assert_syntax_error("x <", 3)
        self.assert_syntax_error("x contains", 10)
        self.assert_syntax_error("x in", 4)
        self.assert_syntax_error("x == 1 AND", 10)
        self.assert_syntax_error("x == 1 OR", 9)
        self.assert_syntax_error("NOT", 3)
        self.assert_syntax_error("AND x == 1", 0)
        self.assert_syntax_error("OR x == 1", 0)

    def test_wrong_operand_kinds(self) -> None:
        self.assert_syntax_error("x == [1]", 5)
        self.assert_syntax_error("x in 1", 5)
        self.assert_syntax_error("x contains [1]", 11)
        self.assert_syntax_error("x == y", 5)
        self.assert_syntax_error("x in [y]", 6)

    def test_list_syntax_errors(self) -> None:
        self.assert_syntax_error("x in [1,]", 8)
        self.assert_syntax_error("x in [1, 2,]", 11)
        self.assert_syntax_error("x in [,1]", 6)
        self.assert_syntax_error("x in [1 2]", 8)
        self.assert_syntax_error("x in [1, 2", 10)
        self.assert_syntax_error("x in [", 6)

    def test_parentheses_and_trailing_tokens(self) -> None:
        self.assert_syntax_error("(x == 1", 7)
        self.assert_syntax_error("((x == 1)", 9)
        self.assert_syntax_error("()", 1)
        self.assert_syntax_error("x == 1 y == 2", 7)
        self.assert_syntax_error("x == 1 )", 7)

    def test_reserved_keywords_and_invalid_field_paths(self) -> None:
        self.assert_syntax_error("true == 1", 0)
        self.assert_syntax_error("in == 1", 0)
        self.assert_syntax_error("user.in == 1", 5)
        self.assert_syntax_error("user.null == 1", 5)
        self.assert_syntax_error("user. == 1", 6)
        self.assert_syntax_error(".user == 1", 0)
        self.assert_syntax_error("user..age == 1", 5)


if __name__ == "__main__":
    unittest.main()
