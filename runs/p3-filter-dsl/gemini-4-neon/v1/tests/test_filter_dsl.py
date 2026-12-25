"""Comprehensive unittest suite for the query filter DSL library."""

from __future__ import annotations

from dataclasses import FrozenInstanceError
from types import MappingProxyType
import unittest

import filter_dsl
from filter_dsl import (
    BinaryExpr,
    ComparisonExpr,
    CompiledFilter,
    EvalError,
    FieldRef,
    FilterError,
    LexError,
    ListLiteral,
    Literal,
    ParseError,
    Token,
    TokenType,
    UnaryExpr,
    compile_filter,
    evaluate,
    parse,
    tokenize,
)


class TestPublicExports(unittest.TestCase):
    """Verify package-level exports and exception hierarchy."""

    def test_all_exports_present(self) -> None:
        expected_symbols = {
            "FilterError",
            "LexError",
            "ParseError",
            "EvalError",
            "TokenType",
            "Token",
            "tokenize",
            "FieldRef",
            "Literal",
            "ListLiteral",
            "ComparisonExpr",
            "UnaryExpr",
            "BinaryExpr",
            "Expr",
            "parse",
            "evaluate",
            "CompiledFilter",
            "compile_filter",
        }
        self.assertEqual(set(filter_dsl.__all__), expected_symbols)
        for symbol_name in expected_symbols:
            self.assertTrue(hasattr(filter_dsl, symbol_name))

    def test_exception_hierarchy_and_attributes(self) -> None:
        lex_error = LexError("bad char", 3)
        parse_error = ParseError("bad syntax", 7)
        eval_error = EvalError("bad type")

        self.assertIsInstance(lex_error, FilterError)
        self.assertIsInstance(parse_error, FilterError)
        self.assertIsInstance(eval_error, FilterError)
        self.assertEqual(lex_error.message, "bad char")
        self.assertEqual(lex_error.position, 3)
        self.assertEqual(parse_error.message, "bad syntax")
        self.assertEqual(parse_error.position, 7)
        self.assertEqual(eval_error.message, "bad type")


class TestLexer(unittest.TestCase):
    """Verify tokenization of all token kinds, escapes, and LexError positions."""

    def test_empty_and_whitespace_only_sources(self) -> None:
        self.assertEqual(tokenize(""), [Token(TokenType.EOF, "", 0)])
        self.assertEqual(tokenize(" \t\n\r "), [Token(TokenType.EOF, "", 5)])

    def test_operators_and_punctuation(self) -> None:
        source = "( ) [ ] , . == != < <= > >="
        tokens = tokenize(source)
        expected_types = [
            TokenType.LPAREN,
            TokenType.RPAREN,
            TokenType.LBRACKET,
            TokenType.RBRACKET,
            TokenType.COMMA,
            TokenType.DOT,
            TokenType.EQ,
            TokenType.NEQ,
            TokenType.LT,
            TokenType.LTE,
            TokenType.GT,
            TokenType.GTE,
            TokenType.EOF,
        ]
        self.assertEqual([token.type for token in tokens], expected_types)
        self.assertEqual(tokens[-1], Token(TokenType.EOF, "", len(source)))

    def test_identifiers_and_case_insensitive_keywords(self) -> None:
        source = "user_1 _private AND and Or nOt iN CoNtAiNs TRUE False NuLl and_more"
        tokens = tokenize(source)
        expected = [
            (TokenType.IDENT, "user_1"),
            (TokenType.IDENT, "_private"),
            (TokenType.AND, "AND"),
            (TokenType.AND, "and"),
            (TokenType.OR, "Or"),
            (TokenType.NOT, "nOt"),
            (TokenType.IN, "iN"),
            (TokenType.CONTAINS, "CoNtAiNs"),
            (TokenType.BOOL, "true"),
            (TokenType.BOOL, "false"),
            (TokenType.NULL, "null"),
            (TokenType.IDENT, "and_more"),
            (TokenType.EOF, ""),
        ]
        self.assertEqual([(token.type, token.value) for token in tokens], expected)

    def test_strings_and_escape_sequences(self) -> None:
        source = r'''"hello\n\t\"\'\\" 'single\n\t\'\"\\' "" '' '''
        tokens = tokenize(source)
        self.assertEqual(tokens[0], Token(TokenType.STRING, "hello\n\t\"'\\", 0))
        self.assertEqual(tokens[1], Token(TokenType.STRING, "single\n\t'\"\\", 18))
        self.assertEqual(tokens[2], Token(TokenType.STRING, "", 37))
        self.assertEqual(tokens[3], Token(TokenType.STRING, "", 40))
        self.assertEqual(tokens[4], Token(TokenType.EOF, "", len(source)))

    def test_numbers_positive_negative_int_and_float(self) -> None:
        source = "0 42 -7 3.14 -0.5"
        tokens = tokenize(source)
        expected = [
            Token(TokenType.NUMBER, "0", 0),
            Token(TokenType.NUMBER, "42", 2),
            Token(TokenType.NUMBER, "-7", 5),
            Token(TokenType.NUMBER, "3.14", 8),
            Token(TokenType.NUMBER, "-0.5", 13),
            Token(TokenType.EOF, "", len(source)),
        ]
        self.assertEqual(tokens, expected)

    def test_lex_errors_report_exact_positions(self) -> None:
        error_cases = [
            ("unterminated double quote", 'x == "abc', 5),
            ("unterminated single quote", "x == 'abc", 5),
            ("trailing backslash before EOF", 'x == "abc\\', 5),
            ("invalid escape sequence", r'x == "a\qb"', 7),
            ("lone equals", "x = 1", 2),
            ("lone equals at EOF", "x =", 2),
            ("lone bang", "x ! 1", 2),
            ("lone bang at EOF", "!", 0),
            ("lone minus before space", "x == - 1", 5),
            ("lone minus at EOF", "-", 0),
            ("trailing decimal dot", "x == 3.", 6),
            ("trailing decimal dot before ident", "3.a", 1),
            ("unexpected symbol", "x == 1 @ 2", 7),
            ("non-ascii identifier start", "x == 1 && y", 7),
        ]
        for label, source, expected_pos in error_cases:
            with self.subTest(label=label, source=source):
                with self.assertRaises(LexError) as context:
                    tokenize(source)
                self.assertEqual(context.exception.position, expected_pos)


class TestParser(unittest.TestCase):
    """Verify grammar rules, precedence, associativity, AST immutability, and ParseError."""

    def test_simple_comparisons_and_literal_types(self) -> None:
        self.assertEqual(
            parse('name == "Alice"'),
            ComparisonExpr(FieldRef(("name",)), "==", Literal("Alice")),
        )
        self.assertEqual(
            parse("age >= 21"),
            ComparisonExpr(FieldRef(("age",)), ">=", Literal(21)),
        )
        self.assertEqual(
            parse("score < -3.5"),
            ComparisonExpr(FieldRef(("score",)), "<", Literal(-3.5)),
        )
        self.assertEqual(
            parse("active != FALSE"),
            ComparisonExpr(FieldRef(("active",)), "!=", Literal(False)),
        )
        self.assertEqual(
            parse("deleted_at == NULL"),
            ComparisonExpr(FieldRef(("deleted_at",)), "==", Literal(None)),
        )
        self.assertEqual(
            parse('tags CONTAINS "python"'),
            ComparisonExpr(FieldRef(("tags",)), "contains", Literal("python")),
        )

    def test_dotted_field_paths(self) -> None:
        expr = parse("user.profile.address.city == 'Tokyo'")
        self.assertEqual(
            expr,
            ComparisonExpr(
                FieldRef(("user", "profile", "address", "city")),
                "==",
                Literal("Tokyo"),
            ),
        )

    def test_in_operator_with_empty_and_non_empty_lists(self) -> None:
        self.assertEqual(
            parse("role IN []"),
            ComparisonExpr(FieldRef(("role",)), "in", ListLiteral(())),
        )
        self.assertEqual(
            parse('role in ["admin", 1, true, null, -2.5]'),
            ComparisonExpr(
                FieldRef(("role",)),
                "in",
                ListLiteral((
                    Literal("admin"),
                    Literal(1),
                    Literal(True),
                    Literal(None),
                    Literal(-2.5),
                )),
            ),
        )

    def test_operator_precedence_not_gt_and_gt_or(self) -> None:
        expr = parse("a == 1 or not b == 2 and c == 3")
        expected = BinaryExpr(
            operator="OR",
            left=ComparisonExpr(FieldRef(("a",)), "==", Literal(1)),
            right=BinaryExpr(
                operator="AND",
                left=UnaryExpr(
                    operator="NOT",
                    operand=ComparisonExpr(FieldRef(("b",)), "==", Literal(2)),
                ),
                right=ComparisonExpr(FieldRef(("c",)), "==", Literal(3)),
            ),
        )
        self.assertEqual(expr, expected)

    def test_left_associativity_of_and_and_or(self) -> None:
        and_expr = parse("a == 1 AND b == 2 AND c == 3")
        self.assertEqual(
            and_expr,
            BinaryExpr(
                operator="AND",
                left=BinaryExpr(
                    operator="AND",
                    left=ComparisonExpr(FieldRef(("a",)), "==", Literal(1)),
                    right=ComparisonExpr(FieldRef(("b",)), "==", Literal(2)),
                ),
                right=ComparisonExpr(FieldRef(("c",)), "==", Literal(3)),
            ),
        )

        or_expr = parse("a == 1 OR b == 2 OR c == 3")
        self.assertEqual(
            or_expr,
            BinaryExpr(
                operator="OR",
                left=BinaryExpr(
                    operator="OR",
                    left=ComparisonExpr(FieldRef(("a",)), "==", Literal(1)),
                    right=ComparisonExpr(FieldRef(("b",)), "==", Literal(2)),
                ),
                right=ComparisonExpr(FieldRef(("c",)), "==", Literal(3)),
            ),
        )

    def test_nested_parentheses_and_chained_not(self) -> None:
        expr = parse("NOT NOT ((a == 1 OR b == 2) AND c == 3)")
        expected = UnaryExpr(
            operator="NOT",
            operand=UnaryExpr(
                operator="NOT",
                operand=BinaryExpr(
                    operator="AND",
                    left=BinaryExpr(
                        operator="OR",
                        left=ComparisonExpr(FieldRef(("a",)), "==", Literal(1)),
                        right=ComparisonExpr(FieldRef(("b",)), "==", Literal(2)),
                    ),
                    right=ComparisonExpr(FieldRef(("c",)), "==", Literal(3)),
                ),
            ),
        )
        self.assertEqual(expr, expected)

    def test_ast_nodes_are_immutable(self) -> None:
        expr = parse("a == 1")
        with self.assertRaises(FrozenInstanceError):
            expr.operator = "!="  # type: ignore[misc]

    def test_parse_errors_report_exact_positions(self) -> None:
        error_cases = [
            ("empty input", "", 0),
            ("whitespace only", "   ", 3),
            ("missing comparison operator", "x 1", 2),
            ("missing RHS at EOF", "x ==", 4),
            ("list RHS for equality", "x == [1]", 5),
            ("scalar RHS for in", "x in 1", 5),
            ("trailing comma in list", "x in [1,]", 8),
            ("unclosed bracket", "x in [1, 2", 10),
            ("unclosed paren", "(x == 1", 7),
            ("empty parens", "()", 1),
            ("trailing closing paren", "x == 1)", 6),
            ("trailing tokens", "x == 1 y == 2", 7),
            ("dangling dot in field path", "a. == 1", 3),
            ("dangling binary operator", "x == 1 AND", 10),
            ("dangling unary operator", "NOT", 3),
        ]
        for label, source, expected_pos in error_cases:
            with self.subTest(label=label, source=source):
                with self.assertRaises(ParseError) as context:
                    parse(source)
                self.assertEqual(context.exception.position, expected_pos)


class TestEvaluator(unittest.TestCase):
    """Verify field resolution, strict typing, operators, and short-circuiting."""

    def test_nested_field_lookup_and_non_dict_mappings(self) -> None:
        record = MappingProxyType({"user": MappingProxyType({"age": 30, "name": "Ada"})})
        self.assertTrue(evaluate(parse('user.name == "Ada" AND user.age == 30'), record))
        self.assertFalse(evaluate(parse("user.age.sub == 1"), record))
        self.assertTrue(evaluate(parse("user.age.sub != 1"), record))

    def test_missing_field_versus_null_value(self) -> None:
        present_null = {"x": None}
        missing_record: dict[str, object] = {}

        self.assertTrue(evaluate(parse("x == null"), present_null))
        self.assertFalse(evaluate(parse("x != null"), present_null))

        self.assertFalse(evaluate(parse("x == null"), missing_record))
        self.assertTrue(evaluate(parse("x != null"), missing_record))
        self.assertFalse(evaluate(parse("x == 1"), missing_record))
        self.assertTrue(evaluate(parse("x != 1"), missing_record))
        self.assertFalse(evaluate(parse("x < 10"), missing_record))
        self.assertFalse(evaluate(parse("x in [null, 1]"), missing_record))
        self.assertFalse(evaluate(parse('x contains "a"'), missing_record))

    def test_strict_equality_distinguishes_bool_from_numbers(self) -> None:
        self.assertFalse(evaluate(parse("x == 1"), {"x": True}))
        self.assertTrue(evaluate(parse("x != 1"), {"x": True}))
        self.assertFalse(evaluate(parse("x == 0"), {"x": False}))
        self.assertFalse(evaluate(parse("x == 1.0"), {"x": True}))
        self.assertFalse(evaluate(parse("x == true"), {"x": 1}))
        self.assertFalse(evaluate(parse("x == false"), {"x": 0}))
        self.assertTrue(evaluate(parse("x == true"), {"x": True}))
        self.assertTrue(evaluate(parse("x == 1.0"), {"x": 1}))
        self.assertTrue(evaluate(parse("x == 1"), {"x": 1.0}))

    def test_numeric_and_string_ordering(self) -> None:
        self.assertTrue(evaluate(parse("n < 10 AND n <= 5 AND n > 4.5 AND n >= 5.0"), {"n": 5}))
        self.assertTrue(evaluate(parse('s < "b" AND s <= "a" AND s > "A" AND s >= "a"'), {"s": "a"}))
        self.assertFalse(evaluate(parse("n > 5"), {"n": 5}))

    def test_ordering_raises_eval_error_on_invalid_types(self) -> None:
        invalid_cases = [
            ("bool field vs int", "x < 2", {"x": True}),
            ("int field vs bool", "x < true", {"x": 0}),
            ("bool vs bool", "x < true", {"x": False}),
            ("null field vs int", "x < 1", {"x": None}),
            ("int field vs null", "x < null", {"x": 1}),
            ("str vs int", "x < 10", {"x": "5"}),
            ("int vs str", 'x < "10"', {"x": 5}),
            ("list vs int", "x < 1", {"x": [1]}),
            ("dict vs int", "x < 1", {"x": {"a": 1}}),
        ]
        for label, source, record in invalid_cases:
            with self.subTest(label=label, source=source):
                with self.assertRaises(EvalError):
                    evaluate(parse(source), record)

    def test_in_operator_uses_strict_equality(self) -> None:
        self.assertTrue(evaluate(parse("x in [1.0, 2]"), {"x": 1}))
        self.assertFalse(evaluate(parse("x in [1, 2]"), {"x": True}))
        self.assertFalse(evaluate(parse("x in [true, false]"), {"x": 1}))
        self.assertTrue(evaluate(parse("x in [null, 1]"), {"x": None}))
        self.assertFalse(evaluate(parse("x in []"), {"x": 1}))

    def test_contains_on_strings_lists_and_tuples(self) -> None:
        self.assertTrue(evaluate(parse('text contains "ell"'), {"text": "hello"}))
        self.assertFalse(evaluate(parse('text contains "xyz"'), {"text": "hello"}))
        self.assertTrue(evaluate(parse("items contains 1.0"), {"items": [1, "a", False]}))
        self.assertFalse(evaluate(parse("items contains true"), {"items": [1, "a", False]}))
        self.assertFalse(evaluate(parse("items contains 0"), {"items": [1, "a", False]}))
        self.assertTrue(evaluate(parse("items contains false"), {"items": [1, "a", False]}))
        self.assertTrue(evaluate(parse("items contains null"), {"items": (1, None)}))

    def test_contains_raises_eval_error_on_invalid_types(self) -> None:
        invalid_cases = [
            ("str contains int", "x contains 1", {"x": "123"}),
            ("str contains null", "x contains null", {"x": "null"}),
            ("int field", "x contains 1", {"x": 123}),
            ("bool field", "x contains true", {"x": True}),
            ("null field", 'x contains "a"', {"x": None}),
            ("dict field", 'x contains "a"', {"x": {"a": 1}}),
        ]
        for label, source, record in invalid_cases:
            with self.subTest(label=label, source=source):
                with self.assertRaises(EvalError):
                    evaluate(parse(source), record)

    def test_short_circuit_skips_rhs_eval_error(self) -> None:
        record = {"ok": False, "bad": "not_a_number"}
        self.assertFalse(evaluate(parse("ok == true AND bad < 10"), record))
        self.assertTrue(evaluate(parse("ok == false OR bad < 10"), record))
        self.assertTrue(evaluate(parse("NOT (ok == true AND bad < 10)"), record))

        # Confirm the RHS actually raises when not short-circuited
        with self.assertRaises(EvalError):
            evaluate(parse("ok == false AND bad < 10"), record)
        with self.assertRaises(EvalError):
            evaluate(parse("ok == true OR bad < 10"), record)


class TestCompiledFilter(unittest.TestCase):
    """Verify compile_filter, CompiledFilter.matches, and filter_records."""

    def test_compile_matches_and_filter_records(self) -> None:
        query = 'role in ["admin", "editor"] AND active == true'
        compiled = compile_filter(query)

        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, query)
        self.assertEqual(compiled.ast, parse(query))

        records = [
            {"id": 1, "role": "admin", "active": True},
            {"id": 2, "role": "viewer", "active": True},
            {"id": 3, "role": "editor", "active": False},
            {"id": 4, "role": "editor", "active": True},
        ]
        self.assertTrue(compiled.matches(records[0]))
        self.assertFalse(compiled.matches(records[1]))

        # Verify generator input is accepted
        matched = compiled.filter_records(record for record in records)
        self.assertEqual(matched, [records[0], records[3]])


class TestRobustness(unittest.TestCase):
    """Verify deep nesting and long chains do not exhaust Python call depth."""

    def test_deeply_nested_parentheses_and_chains(self) -> None:
        depth = 1500
        record = {"x": 1}

        nested_parens = ("(" * depth) + "x == 1" + (")" * depth)
        self.assertTrue(compile_filter(nested_parens).matches(record))

        chained_not = ("NOT " * depth) + "x == 1"
        self.assertTrue(compile_filter(chained_not).matches(record))

        long_and = " AND ".join(["x == 1"] * depth)
        self.assertTrue(compile_filter(long_and).matches(record))


if __name__ == "__main__":
    unittest.main()
