from __future__ import annotations

import unittest

from filter_dsl import FilterSyntaxError, compile_filter, evaluate_filter


class PrecedenceAndAssociativityTests(unittest.TestCase):
    """Tests for operator precedence, associativity, grouping, and unary NOT."""

    def test_not_binds_tighter_than_and_which_binds_tighter_than_or(self) -> None:
        record: dict[str, object] = {"a": True, "b": False, "c": True}

        # Parsed as: (a == true) OR ((NOT (b == false)) AND (c == false)) -> True
        self.assertTrue(evaluate_filter("a == true OR NOT b == false AND c == false", record))

        # Parsed as: ((NOT (a == true)) AND (b == false)) OR (c == false) -> False
        self.assertFalse(evaluate_filter("NOT a == true AND b == false OR c == false", record))

    def test_and_and_or_left_associative_short_circuiting(self) -> None:
        record: dict[str, object] = {"a": 1, "b": 2, "bad": None}

        # ((a == 1 AND b == 0) AND bad < 1) short-circuits before evaluating bad < 1.
        self.assertFalse(evaluate_filter("a == 1 AND b == 0 AND bad < 1", record))

        # ((a == 0 OR b == 2) OR bad < 1) short-circuits before evaluating bad < 1.
        self.assertTrue(evaluate_filter("a == 0 OR b == 2 OR bad < 1", record))

    def test_nested_parentheses_override_precedence(self) -> None:
        record: dict[str, object] = {"a": True, "b": False, "c": False}
        self.assertFalse(evaluate_filter("(a == true OR b == true) AND c == true", record))
        self.assertTrue(evaluate_filter("NOT ((a == false) OR (b == true))", record))

    def test_chained_not_operators(self) -> None:
        record: dict[str, object] = {"a": 1}
        self.assertTrue(evaluate_filter("NOT NOT a == 1", record))
        self.assertFalse(evaluate_filter("NOT NOT NOT a == 1", record))


class AtomicGrammarTests(unittest.TestCase):
    """Tests for dotted field paths and membership list syntax."""

    def test_dotted_field_paths_and_identifier_characters(self) -> None:
        record: dict[str, object] = {"_user": {"profile_2": {"age": 30}}}
        self.assertTrue(evaluate_filter("_user.profile_2.age == 30", record))

    def test_empty_and_non_empty_in_lists(self) -> None:
        record: dict[str, object] = {"status": "open", "code": 200}
        self.assertFalse(evaluate_filter("status in []", record))
        self.assertTrue(evaluate_filter("status in ['closed', 'open', null, 1]", record))
        self.assertTrue(evaluate_filter("code in [100, 200, 300]", record))


class SyntaxErrorOffsetTests(unittest.TestCase):
    """Tests for exact 0-based offsets on grammar errors."""

    def test_grammar_errors_report_exact_offset(self) -> None:
        cases: list[tuple[str, int]] = [
            ("", 0),
            ("   ", 3),
            ("x ==", 4),
            ("x == 1 AND", 10),
            ("NOT", 3),
            ("x in", 4),
            ("x == [1]", 5),
            ("x in 1", 5),
            ("x == y", 5),
            ("x in [1,]", 8),
            ("(x == 1", 7),
            ("x in [1, 2", 10),
            ("x == 1)", 6),
            ("x == 1 y == 2", 7),
            ("user. == 1", 6),
            ("user..age == 1", 5),
            ("user.and == 1", 5),
        ]

        for expression, expected_offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as context:
                    compile_filter(expression)
                self.assertEqual(context.exception.offset, expected_offset)


class DeepNestingTests(unittest.TestCase):
    """Tests that deeply nested expressions do not hit RecursionError."""

    def test_deeply_nested_parentheses(self) -> None:
        depth = 1500
        expression = ("(" * depth) + "x == 1" + (")" * depth)
        compiled = compile_filter(expression)
        self.assertTrue(compiled.matches({"x": 1}))

    def test_deeply_chained_not_operators(self) -> None:
        depth = 1500
        expression = ("NOT " * depth) + "x == 1"
        compiled = compile_filter(expression)
        self.assertTrue(compiled.matches({"x": 1}))

    def test_deeply_chained_and_operators(self) -> None:
        terms = 1500
        expression = " AND ".join(["x == 1"] * terms)
        compiled = compile_filter(expression)
        self.assertTrue(compiled.matches({"x": 1}))


if __name__ == "__main__":
    unittest.main()
