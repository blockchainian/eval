from __future__ import annotations

import unittest

from filter_dsl import FilterError, FilterSyntaxError, compile_filter, evaluate
from filter_dsl.ast import (
    AndExpr,
    ComparisonExpr,
    ComparisonOp,
    InExpr,
    NotExpr,
    OrExpr,
)
from filter_dsl.parser import parse


class TestLexerAndParser(unittest.TestCase):
    def assertSyntaxErrorAt(self, expr: str, expected_pos: int) -> FilterSyntaxError:
        with self.assertRaises(FilterSyntaxError) as ctx:
            parse(expr)
        err = ctx.exception
        self.assertIsInstance(err, FilterError)
        self.assertEqual(err.position, expected_pos, f"For {expr!r}: {err}")
        self.assertTrue(len(err.message) > 0)
        return err

    def test_case_insensitive_keywords(self) -> None:
        expr = "not a == True aNd b == FALSE Or c == NuLl AnD d In [1] aNd e CoNtAiNs 'x'"
        ast = parse(expr)
        self.assertIsInstance(ast, OrExpr)
        self.assertTrue(
            evaluate(
                "NoT a == TrUe AnD b == FaLsE oR c == nUlL",
                {"a": False, "b": False, "c": 1},
            )
        )

    def test_reserved_keywords_rejected_as_field_identifiers(self) -> None:
        for kw in ("AND", "and", "OR", "or", "NOT", "not", "IN", "in", "CONTAINS", "contains", "true", "false", "null"):
            if kw.lower() == "not":
                # `not == 1` fails after `not` when expecting field identifier at `==` (pos 4)
                self.assertSyntaxErrorAt(f"{kw} == 1", len(kw) + 1)
            else:
                self.assertSyntaxErrorAt(f"{kw} == 1", 0)
            self.assertSyntaxErrorAt(f"user.{kw} == 1", 5)

    def test_string_literals_and_escapes(self) -> None:
        double_quoted = r'msg == "a\\b\"c\'d\ne\tf"'
        ast_dq = parse(double_quoted)
        self.assertEqual(
            ast_dq,
            ComparisonExpr(("msg",), ComparisonOp.EQ, "a\\b\"c'd\ne\tf"),
        )

        single_quoted = r"msg == 'a\\b\"c\'d\ne\tf'"
        ast_sq = parse(single_quoted)
        self.assertEqual(
            ast_sq,
            ComparisonExpr(("msg",), ComparisonOp.EQ, "a\\b\"c'd\ne\tf"),
        )

        self.assertTrue(evaluate('s == ""', {"s": ""}))
        self.assertTrue(evaluate("s == ''", {"s": ""}))

    def test_numeric_literals_int_and_float(self) -> None:
        cases: list[tuple[str, int | float, type]] = [
            ("n == 0", 0, int),
            ("n == 42", 42, int),
            ("n == -7", -7, int),
            ("n == 3.14", 3.14, float),
            ("n == -0.5", -0.5, float),
            ("n == 0.0", 0.0, float),
        ]
        for expr, expected_val, expected_type in cases:
            ast = parse(expr)
            self.assertIsInstance(ast, ComparisonExpr)
            assert isinstance(ast, ComparisonExpr)
            self.assertEqual(ast.value, expected_val)
            self.assertIs(type(ast.value), expected_type)

    def test_whitespace_handling(self) -> None:
        expr = " \t\n\r a \t == \r\n 1 \t "
        self.assertTrue(evaluate(expr, {"a": 1}))
        # Non-ASCII or non-listed whitespace like \v or \u00a0 is an error
        self.assertSyntaxErrorAt("a ==\x0b1", 4)
        self.assertSyntaxErrorAt("a ==\u00a01", 4)

    def test_lexical_errors_with_exact_positions(self) -> None:
        # Unterminated strings
        self.assertSyntaxErrorAt('a == "hello', 5)
        self.assertSyntaxErrorAt("a == 'hello", 5)
        self.assertSyntaxErrorAt('a == "hello\\', 5)

        # Invalid escape sequences
        self.assertSyntaxErrorAt(r'a == "bad\x"', 9)
        self.assertSyntaxErrorAt(r"a == 'bad\r'", 9)

        # Lone =, !, -
        self.assertSyntaxErrorAt("a = 1", 2)
        self.assertSyntaxErrorAt("a ! 1", 2)
        self.assertSyntaxErrorAt("a =", 2)
        self.assertSyntaxErrorAt("a !", 2)
        self.assertSyntaxErrorAt("a == -", 5)
        self.assertSyntaxErrorAt("a == - 1", 5)
        self.assertSyntaxErrorAt("a == -a", 5)
        self.assertSyntaxErrorAt("a == -.5", 5)

        # Trailing dot on numbers
        self.assertSyntaxErrorAt("a == 3.", 6)
        self.assertSyntaxErrorAt("a == -3. ", 7)
        self.assertSyntaxErrorAt("a == 3.a", 6)

        # Unexpected characters
        self.assertSyntaxErrorAt("a == 1 @", 7)
        self.assertSyntaxErrorAt("$a == 1", 0)
        self.assertSyntaxErrorAt("a == 1 & b == 2", 7)

    def test_precedence_and_associativity(self) -> None:
        # NOT > AND > OR
        ast = parse("a == 1 OR NOT b == 2 AND c == 3")
        expected = OrExpr(
            ComparisonExpr(("a",), ComparisonOp.EQ, 1),
            AndExpr(
                NotExpr(ComparisonExpr(("b",), ComparisonOp.EQ, 2)),
                ComparisonExpr(("c",), ComparisonOp.EQ, 3),
            ),
        )
        self.assertEqual(ast, expected)

        # Left-associativity of AND
        ast_and = parse("a == 1 AND b == 2 AND c == 3")
        self.assertEqual(
            ast_and,
            AndExpr(
                AndExpr(
                    ComparisonExpr(("a",), ComparisonOp.EQ, 1),
                    ComparisonExpr(("b",), ComparisonOp.EQ, 2),
                ),
                ComparisonExpr(("c",), ComparisonOp.EQ, 3),
            ),
        )

        # Left-associativity of OR
        ast_or = parse("a == 1 OR b == 2 OR c == 3")
        self.assertEqual(
            ast_or,
            OrExpr(
                OrExpr(
                    ComparisonExpr(("a",), ComparisonOp.EQ, 1),
                    ComparisonExpr(("b",), ComparisonOp.EQ, 2),
                ),
                ComparisonExpr(("c",), ComparisonOp.EQ, 3),
            ),
        )

        # Nested parentheses override precedence
        ast_parens = parse("((a == 1 OR b == 2) AND NOT (c == 3 OR d == 4))")
        self.assertEqual(
            ast_parens,
            AndExpr(
                OrExpr(
                    ComparisonExpr(("a",), ComparisonOp.EQ, 1),
                    ComparisonExpr(("b",), ComparisonOp.EQ, 2),
                ),
                NotExpr(
                    OrExpr(
                        ComparisonExpr(("c",), ComparisonOp.EQ, 3),
                        ComparisonExpr(("d",), ComparisonOp.EQ, 4),
                    )
                ),
            ),
        )

        # Chained NOT NOT
        ast_not = parse("NOT NOT a == 1")
        self.assertEqual(
            ast_not,
            NotExpr(NotExpr(ComparisonExpr(("a",), ComparisonOp.EQ, 1))),
        )

    def test_dotted_field_paths_and_in_lists(self) -> None:
        ast_path = parse("user.profile.age_2 >= 18")
        self.assertEqual(
            ast_path,
            ComparisonExpr(("user", "profile", "age_2"), ComparisonOp.GE, 18),
        )

        ast_empty_in = parse("x in []")
        self.assertEqual(ast_empty_in, InExpr(("x",), ()))

        ast_in = parse("x in [1, -2.5, 'a', true, false, null]")
        self.assertEqual(
            ast_in,
            InExpr(("x",), (1, -2.5, "a", True, False, None)),
        )

    def test_syntax_errors_with_exact_positions(self) -> None:
        # Empty / whitespace-only input
        self.assertSyntaxErrorAt("", 0)
        self.assertSyntaxErrorAt("   \t\n", 5)

        # Missing operands
        self.assertSyntaxErrorAt("a ==", 4)
        self.assertSyntaxErrorAt("a == 1 AND", 10)
        self.assertSyntaxErrorAt("a == 1 OR", 9)
        self.assertSyntaxErrorAt("NOT", 3)
        self.assertSyntaxErrorAt("a", 1)
        self.assertSyntaxErrorAt("a. == 1", 3)
        self.assertSyntaxErrorAt("a..b == 1", 2)

        # Wrong operand kinds
        self.assertSyntaxErrorAt("x == [1]", 5)
        self.assertSyntaxErrorAt("x in 1", 5)
        self.assertSyntaxErrorAt("x == y", 5)
        self.assertSyntaxErrorAt("x in [y]", 6)

        # Trailing comma and bad list syntax
        self.assertSyntaxErrorAt("x in [1,]", 8)
        self.assertSyntaxErrorAt("x in [,1]", 6)
        self.assertSyntaxErrorAt("x in [1 2]", 8)

        # Unclosed parentheses / brackets
        self.assertSyntaxErrorAt("(a == 1", 7)
        self.assertSyntaxErrorAt("((a == 1)", 9)
        self.assertSyntaxErrorAt("x in [1, 2", 10)
        self.assertSyntaxErrorAt("x in [", 6)

        # Trailing tokens
        self.assertSyntaxErrorAt("a == 1 b == 2", 7)
        self.assertSyntaxErrorAt("a == 1 )", 7)
        self.assertSyntaxErrorAt("a == 1.2.3", 8)

        # Compile also raises FilterSyntaxError
        with self.assertRaises(FilterSyntaxError) as ctx:
            compile_filter("x == [1]")
        self.assertEqual(ctx.exception.position, 5)


if __name__ == "__main__":
    unittest.main()
