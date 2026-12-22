"""Unit tests for grammar, precedence, associativity, and syntax errors."""

from __future__ import annotations

import unittest

from filter_dsl import FilterSyntaxError, compile_filter, evaluate_filter
from filter_dsl.ast_nodes import LogicalExpr, LogicalOperator, NotExpr


class TestGrammarPrecedenceAndAssociativity(unittest.TestCase):
    """Tests for operator precedence, associativity, and grouping."""

    def test_not_binds_tighter_than_and_which_binds_tighter_than_or(self) -> None:
        # True OR (False AND (NOT False)) -> True OR False -> True
        # If OR bound tighter than AND: (True OR False) AND (NOT False) -> True
        # Distinguish with: True OR True AND False -> True OR (True AND False) == True
        # whereas (True OR True) AND False == False.
        record = {"a": 1, "b": 2, "c": 3}
        self.assertTrue(evaluate_filter("a == 1 OR b == 2 AND c == 99", record))

        # NOT binds tighter than AND:
        # NOT a == 99 AND b == 2 -> (NOT False) AND True -> True
        # NOT a == 1 AND b == 99 -> (NOT True) AND False -> False
        # NOT (a == 1 AND b == 99) -> NOT False -> True
        self.assertTrue(evaluate_filter("NOT a == 99 AND b == 2", record))
        self.assertFalse(evaluate_filter("NOT a == 1 AND b == 99", record))
        self.assertTrue(evaluate_filter("NOT (a == 1 AND b == 99)", record))

    def test_and_and_or_are_left_associative(self) -> None:
        and_filter = compile_filter("a == 1 AND b == 2 AND c == 3")
        root_and = and_filter._root
        self.assertIsInstance(root_and, LogicalExpr)
        assert isinstance(root_and, LogicalExpr)
        self.assertIs(root_and.operator, LogicalOperator.AND)
        self.assertIsInstance(root_and.left, LogicalExpr)

        or_filter = compile_filter("a == 1 OR b == 2 OR c == 3")
        root_or = or_filter._root
        self.assertIsInstance(root_or, LogicalExpr)
        assert isinstance(root_or, LogicalExpr)
        self.assertIs(root_or.operator, LogicalOperator.OR)
        self.assertIsInstance(root_or.left, LogicalExpr)

    def test_chained_not_is_right_recursive(self) -> None:
        compiled = compile_filter("NOT NOT a == 1")
        root = compiled._root
        self.assertIsInstance(root, NotExpr)
        assert isinstance(root, NotExpr)
        self.assertIsInstance(root.operand, NotExpr)

        self.assertTrue(compiled.matches({"a": 1}))
        self.assertFalse(compiled.matches({"a": 2}))
        self.assertFalse(evaluate_filter("NOT NOT NOT a == 1", {"a": 1}))

    def test_nested_parentheses_and_dotted_paths(self) -> None:
        expression = "((user.profile.age >= 18) AND (NOT (user.status == 'banned')))"
        record = {"user": {"profile": {"age": 21}, "status": "active"}}
        self.assertTrue(evaluate_filter(expression, record))

    def test_empty_and_non_empty_in_lists(self) -> None:
        self.assertFalse(evaluate_filter("x in []", {"x": 1}))
        self.assertTrue(evaluate_filter("x in [1, 'a', true, null, -2.5]", {"x": -2.5}))

    def test_deeply_nested_parentheses_and_chained_not_do_not_overflow(self) -> None:
        depth = 1500
        parens_expr = "(" * depth + "x == 1" + ")" * depth
        self.assertTrue(evaluate_filter(parens_expr, {"x": 1}))

        not_expr = "NOT " * depth + "x == 1"
        self.assertTrue(evaluate_filter(not_expr, {"x": 1}))

        and_expr = " AND ".join(["x == 1"] * depth)
        self.assertTrue(evaluate_filter(and_expr, {"x": 1}))


class TestSyntaxErrorsAndOffsets(unittest.TestCase):
    """Tests for syntax error detection with exact 0-based offsets."""

    def test_empty_and_whitespace_only_inputs(self) -> None:
        cases = [
            ("", 0),
            ("   ", 3),
            (" \t\n\r ", 5),
        ]
        for expression, expected_offset in cases:
            with self.subTest(expression=repr(expression)):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    compile_filter(expression)
                self.assertEqual(ctx.exception.offset, expected_offset)

    def test_reserved_keywords_rejected_in_field_paths(self) -> None:
        cases = [
            ("true == 1", 0),
            ("AND == 1", 0),
            ("user.in == 1", 5),
            ("user.null == 1", 5),
            ("user.OR == 1", 5),
        ]
        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    compile_filter(expression)
                self.assertEqual(ctx.exception.offset, expected_offset)

    def test_missing_operands_and_incomplete_expressions(self) -> None:
        cases = [
            ("x", 1),
            ("x.", 2),
            ("x. == 1", 3),
            ("x ==", 4),
            ("x == 1 AND", 10),
            ("x == 1 OR", 9),
            ("NOT", 3),
            ("()", 1),
        ]
        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    compile_filter(expression)
                self.assertEqual(ctx.exception.offset, expected_offset)

    def test_wrong_operand_kinds(self) -> None:
        cases = [
            ("x == [1]", 5),
            ("x != []", 5),
            ("x contains [1]", 11),
            ("x in 1", 5),
            ("x in 'abc'", 5),
            ("x in (1)", 5),
            ("x in [y]", 6),
            ("x in [[1]]", 6),
            ("x == y", 5),
        ]
        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    compile_filter(expression)
                self.assertEqual(ctx.exception.offset, expected_offset)

    def test_trailing_comma_and_malformed_lists(self) -> None:
        cases = [
            ("x in [1,]", 8),
            ("x in [,]", 6),
            ("x in [1 2]", 8),
        ]
        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    compile_filter(expression)
                self.assertEqual(ctx.exception.offset, expected_offset)

    def test_unclosed_parentheses_and_brackets(self) -> None:
        cases = [
            ("(x == 1", 7),
            ("((x == 1)", 9),
            ("x in [1, 2", 10),
            ("x in [", 6),
        ]
        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    compile_filter(expression)
                self.assertEqual(ctx.exception.offset, expected_offset)

    def test_trailing_tokens(self) -> None:
        cases = [
            ("x == 1 y == 2", 7),
            ("x == 1 )", 7),
            ("x == 1 == 2", 7),
            ("x == 3.14.5", 9),
        ]
        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    compile_filter(expression)
                self.assertEqual(ctx.exception.offset, expected_offset)


if __name__ == "__main__":
    unittest.main()
