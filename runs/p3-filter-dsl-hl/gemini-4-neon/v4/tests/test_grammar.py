"""Tests for query filter DSL grammar, precedence, and syntax errors."""

from __future__ import annotations

import unittest

from filter_dsl import FilterSyntaxError, compile_filter, evaluate_filter


class TestGrammarAndPrecedence(unittest.TestCase):
    """Operator precedence, associativity, grouping, and path syntax."""

    def test_precedence_not_binds_tighter_than_and_and_or(self) -> None:
        record = {"a": True, "b": False, "c": True}

        # Parsed as: (a == true) OR ((b == true) AND (c == false)) -> True
        self.assertTrue(
            evaluate_filter("a == true OR b == true AND c == false", record)
        )
        # Parsed as: (NOT (a == true)) AND (b == false) -> False
        self.assertFalse(evaluate_filter("NOT a == true AND b == false", record))
        # Parsed as: (NOT (a == false)) AND (b == false) -> True
        self.assertTrue(evaluate_filter("NOT a == false AND b == false", record))
        # Parsed as: (a == false) OR (NOT (b == true)) -> True
        self.assertTrue(evaluate_filter("a == false OR NOT b == true", record))

    def test_parentheses_override_precedence(self) -> None:
        record = {"a": True, "b": False, "c": False}

        self.assertFalse(
            evaluate_filter("(a == true OR b == true) AND c == true", record)
        )
        self.assertTrue(
            evaluate_filter("NOT (a == true AND b == true)", record)
        )
        self.assertTrue(evaluate_filter("(((a == true)))", record))

    def test_chained_not(self) -> None:
        record = {"a": 1}

        self.assertTrue(evaluate_filter("NOT NOT a == 1", record))
        self.assertFalse(evaluate_filter("NOT NOT NOT a == 1", record))
        self.assertTrue(evaluate_filter("NOT (NOT (a == 1))", record))

    def test_left_associativity_of_and_and_or(self) -> None:
        # Left-associativity of AND: ((false AND bad1) AND bad2) short-circuits before bad1/bad2
        # Left-associativity of OR: ((true OR bad1) OR bad2) short-circuits before bad1/bad2
        record = {"ok": True, "bad": None}

        self.assertFalse(
            evaluate_filter("ok == false AND bad < 1 AND bad > 1", record)
        )
        self.assertTrue(
            evaluate_filter("ok == true OR bad < 1 OR bad > 1", record)
        )

    def test_dotted_field_paths_and_identifier_characters(self) -> None:
        record = {"_root": {"user_2": {"profile": {"age": 30}}}}
        self.assertTrue(evaluate_filter("_root.user_2.profile.age == 30", record))

    def test_empty_and_non_empty_in_lists(self) -> None:
        record = {"x": 2}

        self.assertFalse(evaluate_filter("x in []", record))
        self.assertTrue(evaluate_filter("x in [1, 2, 3]", record))
        self.assertTrue(evaluate_filter("x in ['a', true, null, 2.0]", record))

    def test_deep_nesting_and_long_chains_do_not_overflow_stack(self) -> None:
        depth = 2000

        nested_parens = "(" * depth + "x == 1" + ")" * depth
        self.assertTrue(evaluate_filter(nested_parens, {"x": 1}))

        chained_not = "NOT " * depth + "x == 1"
        self.assertTrue(evaluate_filter(chained_not, {"x": 1}))

        long_and = " AND ".join(["x == 1"] * depth)
        self.assertTrue(evaluate_filter(long_and, {"x": 1}))


class TestSyntaxErrors(unittest.TestCase):
    """Exact 0-based offsets for malformed expressions."""

    def _assert_syntax_error_offset(self, expression: str, expected_offset: int) -> None:
        with self.assertRaises(FilterSyntaxError) as ctx:
            compile_filter(expression)

        self.assertEqual(ctx.exception.offset, expected_offset)

    def test_empty_and_whitespace_only_input(self) -> None:
        self._assert_syntax_error_offset("", 0)
        self._assert_syntax_error_offset("   \t\n ", 6)

    def test_missing_operands(self) -> None:
        cases = [
            ("x ==", 4),
            ("x == ", 5),
            ("x == 1 AND", 10),
            ("x == 1 OR ", 10),
            ("NOT", 3),
            ("NOT ", 4),
            ("()", 1),
            ("x", 1),
        ]

        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                self._assert_syntax_error_offset(expression, expected_offset)

    def test_wrong_operand_kinds(self) -> None:
        cases = [
            ("x == [1]", 5),
            ("x != [1]", 5),
            ("x < [1]", 4),
            ("x contains [1]", 11),
            ("x in 1", 5),
            ("x in 'abc'", 5),
            ("x in null", 5),
            ("x == y", 5),
            ("x in [y]", 6),
            ("x in [[1]]", 6),
        ]

        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                self._assert_syntax_error_offset(expression, expected_offset)

    def test_list_comma_and_bracket_errors(self) -> None:
        cases = [
            ("x in [1,]", 8),
            ("x in [1, 2,]", 11),
            ("x in [,1]", 6),
            ("x in [1 2]", 8),
            ("x in [1, 2", 10),
            ("x in [", 6),
        ]

        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                self._assert_syntax_error_offset(expression, expected_offset)

    def test_parenthesis_and_trailing_token_errors(self) -> None:
        cases = [
            ("(x == 1", 7),
            ("((x == 1)", 9),
            ("x == 1)", 6),
            ("x == 1 y == 2", 7),
            ("x == 1 2", 7),
            ("x == 3.14.15", 9),
        ]

        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                self._assert_syntax_error_offset(expression, expected_offset)

    def test_reserved_keywords_and_malformed_paths(self) -> None:
        cases = [
            ("true == true", 0),
            ("false == false", 0),
            ("null == null", 0),
            ("and == 1", 0),
            ("or == 1", 0),
            ("in == 1", 0),
            ("contains == 1", 0),
            ("user.and == 1", 5),
            ("user.true == 1", 5),
            ("user. == 1", 6),
            ("user..name == 'a'", 5),
            (".name == 'a'", 0),
        ]

        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                self._assert_syntax_error_offset(expression, expected_offset)


if __name__ == "__main__":
    unittest.main()
