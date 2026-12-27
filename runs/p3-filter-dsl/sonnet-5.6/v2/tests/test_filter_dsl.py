"""Behavioral tests for the public filter_dsl API."""

from __future__ import annotations

import unittest
from collections.abc import Mapping
from typing import Any

from filter_dsl import (
    BinaryExpr,
    ComparisonExpr,
    CompiledFilter,
    EvalError,
    Expr,
    FieldRef,
    LexError,
    ListLiteral,
    Literal,
    ParseError,
    TokenType,
    UnaryExpr,
    compile_filter,
    evaluate,
    parse,
    tokenize,
)

NESTING_DEPTH = 20_000


def build_equality(field_name: str, literal_value: int) -> ComparisonExpr:
    return ComparisonExpr(FieldRef((field_name,)), "==", Literal(literal_value))


def evaluate_source(source: str, record: Mapping[str, Any]) -> bool:
    return evaluate(parse(source), record)


class TokenizeTests(unittest.TestCase):
    def test_emits_every_token_type_with_value_and_position(self) -> None:
        source = "a_1 'x' 42 true null ()[],. == != < <= > >= AND OR NOT IN CONTAINS"

        tokens = tokenize(source)

        self.assertEqual(
            [(token.type, token.value, token.position) for token in tokens],
            [
                (TokenType.IDENT, "a_1", 0),
                (TokenType.STRING, "x", 4),
                (TokenType.NUMBER, "42", 8),
                (TokenType.BOOL, "true", 11),
                (TokenType.NULL, "null", 16),
                (TokenType.LPAREN, "(", 21),
                (TokenType.RPAREN, ")", 22),
                (TokenType.LBRACKET, "[", 23),
                (TokenType.RBRACKET, "]", 24),
                (TokenType.COMMA, ",", 25),
                (TokenType.DOT, ".", 26),
                (TokenType.EQ, "==", 28),
                (TokenType.NEQ, "!=", 31),
                (TokenType.LT, "<", 34),
                (TokenType.LTE, "<=", 36),
                (TokenType.GT, ">", 39),
                (TokenType.GTE, ">=", 41),
                (TokenType.AND, "AND", 44),
                (TokenType.OR, "OR", 48),
                (TokenType.NOT, "NOT", 51),
                (TokenType.IN, "IN", 55),
                (TokenType.CONTAINS, "CONTAINS", 58),
                (TokenType.EOF, "", len(source)),
            ],
        )

    def test_matches_keywords_case_insensitively(self) -> None:
        tokens = tokenize("and Or nOt iN Contains")

        self.assertEqual(
            [token.type for token in tokens],
            [
                TokenType.AND,
                TokenType.OR,
                TokenType.NOT,
                TokenType.IN,
                TokenType.CONTAINS,
                TokenType.EOF,
            ],
        )

    def test_normalizes_literal_keyword_values(self) -> None:
        tokens = tokenize("TRUE False NuLL")

        self.assertEqual(
            [(token.type, token.value) for token in tokens[:-1]],
            [
                (TokenType.BOOL, "true"),
                (TokenType.BOOL, "false"),
                (TokenType.NULL, "null"),
            ],
        )

    def test_keeps_keyword_prefixed_identifiers_whole(self) -> None:
        tokens = tokenize("order")

        self.assertEqual((tokens[0].type, tokens[0].value), (TokenType.IDENT, "order"))

    def test_skips_all_whitespace_characters(self) -> None:
        tokens = tokenize(" \t\r\na\n")

        self.assertEqual(
            [(token.type, token.position) for token in tokens],
            [(TokenType.IDENT, 4), (TokenType.EOF, 6)],
        )

    def test_unescapes_quoted_strings(self) -> None:
        string_cases: list[tuple[str, str]] = [
            ('"it\'s"', "it's"),
            ("'say \"hi\"'", 'say "hi"'),
            (r"'\\'", "\\"),
            (r'"\""', '"'),
            (r"'\''", "'"),
            (r"'\n'", "\n"),
            (r"'\t'", "\t"),
        ]

        for source, expected_text in string_cases:
            with self.subTest(source=source):
                string_token = tokenize(source)[0]

                self.assertEqual(string_token.type, TokenType.STRING)
                self.assertEqual(string_token.value, expected_text)

    def test_scans_signed_integers_and_floats(self) -> None:
        for source in ("0", "42", "-7", "3.14", "-0.5"):
            with self.subTest(source=source):
                number_token, eof_token = tokenize(source)

                self.assertEqual(
                    (number_token.type, number_token.value), (TokenType.NUMBER, source)
                )
                self.assertEqual(eof_token.type, TokenType.EOF)

    def test_reports_lex_error_position(self) -> None:
        error_cases: list[tuple[str, str, int]] = [
            ("unterminated string", "a == 'bc", 5),
            ("invalid escape", r"a == 'b\q'", 7),
            ("lone equals", "a = 1", 2),
            ("lone bang", "a ! 1", 2),
            ("lone minus", "a == -", 5),
            ("trailing dot", "a == 3.", 6),
            ("unexpected character", "a @ 1", 2),
        ]

        for case_name, source, expected_position in error_cases:
            with self.subTest(case_name):
                with self.assertRaises(LexError) as caught:
                    tokenize(source)

                self.assertEqual(caught.exception.position, expected_position)


class ParseTests(unittest.TestCase):
    def test_normalizes_comparison_operators(self) -> None:
        operator_cases: list[tuple[str, str]] = [
            ("==", "=="),
            ("!=", "!="),
            ("<", "<"),
            ("<=", "<="),
            (">", ">"),
            (">=", ">="),
            ("CONTAINS", "contains"),
        ]

        for source_operator, expected_operator in operator_cases:
            with self.subTest(operator=source_operator):
                self.assertEqual(
                    parse(f"x {source_operator} 'a'"),
                    ComparisonExpr(FieldRef(("x",)), expected_operator, Literal("a")),
                )

    def test_converts_literals_to_exact_python_types(self) -> None:
        literal_cases: list[tuple[str, str | int | float | bool | None]] = [
            ("'1'", "1"),
            ("1", 1),
            ("1.0", 1.0),
            ("true", True),
            ("false", False),
            ("null", None),
        ]

        for literal_source, expected_value in literal_cases:
            with self.subTest(literal=literal_source):
                comparison = parse(f"x == {literal_source}")

                assert isinstance(comparison, ComparisonExpr)
                assert isinstance(comparison.value, Literal)
                # Compare types too, because 1 == 1.0 == True in Python.
                self.assertIs(type(comparison.value.value), type(expected_value))
                self.assertEqual(comparison.value.value, expected_value)

    def test_parses_dotted_field_path(self) -> None:
        self.assertEqual(
            parse("user.address.zip == 1"),
            ComparisonExpr(FieldRef(("user", "address", "zip")), "==", Literal(1)),
        )

    def test_parses_membership_lists(self) -> None:
        list_cases: list[tuple[str, tuple[Literal, ...]]] = [
            ("[]", ()),
            ("[1, 'a', null]", (Literal(1), Literal("a"), Literal(None))),
        ]

        for list_source, expected_items in list_cases:
            with self.subTest(list=list_source):
                self.assertEqual(
                    parse(f"x IN {list_source}"),
                    ComparisonExpr(FieldRef(("x",)), "in", ListLiteral(expected_items)),
                )

    def test_binds_not_over_and_over_or(self) -> None:
        self.assertEqual(
            parse("a == 1 or not b == 2 and c == 3"),
            BinaryExpr(
                "OR",
                build_equality("a", 1),
                BinaryExpr(
                    "AND",
                    UnaryExpr("NOT", build_equality("b", 2)),
                    build_equality("c", 3),
                ),
            ),
        )

    def test_associates_binary_operators_to_the_left(self) -> None:
        for operator in ("AND", "OR"):
            with self.subTest(operator=operator):
                self.assertEqual(
                    parse(f"a == 1 {operator} b == 2 {operator} c == 3"),
                    BinaryExpr(
                        operator,
                        BinaryExpr(
                            operator, build_equality("a", 1), build_equality("b", 2)
                        ),
                        build_equality("c", 3),
                    ),
                )

    def test_nested_parentheses_override_precedence(self) -> None:
        self.assertEqual(
            parse("NOT ((a == 1 OR (b == 2)) AND c == 3)"),
            UnaryExpr(
                "NOT",
                BinaryExpr(
                    "AND",
                    BinaryExpr("OR", build_equality("a", 1), build_equality("b", 2)),
                    build_equality("c", 3),
                ),
            ),
        )

    def test_nests_chained_not(self) -> None:
        self.assertEqual(
            parse("NOT NOT a == 1"),
            UnaryExpr("NOT", UnaryExpr("NOT", build_equality("a", 1))),
        )

    def test_reports_parse_error_position(self) -> None:
        error_cases: list[tuple[str, str, int]] = [
            ("empty input", "", 0),
            ("blank input", "  ", 2),
            ("missing operator", "x", 1),
            ("missing right-hand side", "x ==", 4),
            ("missing right operand", "x == 1 AND", 10),
            ("missing path segment", "x. == 1", 3),
            ("list for equality", "x == [1]", 5),
            ("list for contains", "x contains [1]", 11),
            ("scalar for in", "x in 1", 5),
            ("field as right-hand side", "x == y", 5),
            ("trailing comma", "x in [1,]", 8),
            ("unclosed parenthesis", "(x == 1", 7),
            ("unclosed bracket", "x in [1", 7),
            ("trailing token", "x == 1 y", 7),
            ("unmatched closing parenthesis", "x == 1)", 6),
        ]

        for case_name, source, expected_position in error_cases:
            with self.subTest(case_name):
                with self.assertRaises(ParseError) as caught:
                    parse(source)

                self.assertEqual(caught.exception.position, expected_position)


class EvaluateTests(unittest.TestCase):
    def test_resolves_nested_fields(self) -> None:
        record = {"user": {"address": {"city": "Oslo"}}}

        self.assertIs(evaluate_source("user.address.city == 'Oslo'", record), True)

    def test_distinguishes_missing_from_null(self) -> None:
        equality_cases: list[tuple[str, dict[str, Any], bool]] = [
            ("x == null", {}, False),
            ("x != null", {}, True),
            ("x != 1", {}, True),
            ("x == null", {"x": None}, True),
            ("x != null", {"x": None}, False),
            # Traversing through a non-mapping also resolves to missing.
            ("x.y == null", {"x": None}, False),
        ]

        for source, record, expected_match in equality_cases:
            with self.subTest(source=source, record=record):
                self.assertIs(evaluate_source(source, record), expected_match)

    def test_missing_field_never_matches_other_operators(self) -> None:
        for source in ("x < 1", "x <= 1", "x > 1", "x >= 1", "x in [null]", "x contains 1"):
            with self.subTest(source=source):
                self.assertIs(evaluate_source(source, {}), False)

    def test_equality_separates_bool_from_numbers(self) -> None:
        equality_cases: list[tuple[str, Any, bool]] = [
            ("x == 1", True, False),
            ("x != 1", True, True),
            ("x == 0", False, False),
            ("x == 1.0", True, False),
            ("x == true", 1, False),
            ("x == true", True, True),
            ("x == 1.0", 1, True),
        ]

        for source, field_value, expected_match in equality_cases:
            with self.subTest(source=source, field_value=field_value):
                self.assertIs(evaluate_source(source, {"x": field_value}), expected_match)

    def test_orders_numbers_and_strings(self) -> None:
        ordering_cases: list[tuple[str, Any, bool]] = [
            ("x < 2", 2, False),
            ("x <= 2", 2, True),
            ("x > 2", 2, False),
            ("x >= 2", 2, True),
            ("x < 2.5", 2, True),
            ("x > 'apple'", "banana", True),
        ]

        for source, field_value, expected_match in ordering_cases:
            with self.subTest(source=source, field_value=field_value):
                self.assertIs(evaluate_source(source, {"x": field_value}), expected_match)

    def test_rejects_unordered_types(self) -> None:
        invalid_cases: list[tuple[str, Any]] = [
            ("x < 1", None),
            ("x < 1", True),
            ("x < 1", "1"),
            ("x < 1", [1]),
            ("x < 1", {"y": 1}),
            ("x < 'a'", 1),
            ("x < true", 1),
            ("x < null", None),
        ]

        for source, field_value in invalid_cases:
            with self.subTest(source=source, field_value=field_value):
                with self.assertRaises(EvalError):
                    evaluate_source(source, {"x": field_value})

    def test_membership_uses_strict_equality(self) -> None:
        membership_cases: list[tuple[str, Any, bool]] = [
            ("x in ['a', 'b']", "b", True),
            ("x in ['a', 'b']", "c", False),
            ("x in []", "a", False),
            ("x in [0, 1]", True, False),
            ("x in [1.0]", 1, True),
            ("x in [null]", None, True),
        ]

        for source, field_value, expected_match in membership_cases:
            with self.subTest(source=source, field_value=field_value):
                self.assertIs(evaluate_source(source, {"x": field_value}), expected_match)

    def test_contains_searches_strings_and_sequences(self) -> None:
        containment_cases: list[tuple[str, Any, bool]] = [
            ("x contains 'ell'", "hello", True),
            ("x contains 'z'", "hello", False),
            ("x contains 'a'", ["a", "b"], True),
            ("x contains 2", (1, 2), True),
            ("x contains 1", [True], False),
        ]

        for source, field_value, expected_match in containment_cases:
            with self.subTest(source=source, field_value=field_value):
                self.assertIs(evaluate_source(source, {"x": field_value}), expected_match)

    def test_contains_rejects_unsupported_types(self) -> None:
        invalid_cases: list[tuple[str, Any]] = [
            ("x contains 1", "a1"),
            ("x contains 1", 1),
            ("x contains true", True),
            ("x contains null", None),
            ("x contains 'a'", {"a": 1}),
        ]

        for source, field_value in invalid_cases:
            with self.subTest(source=source, field_value=field_value):
                with self.assertRaises(EvalError):
                    evaluate_source(source, {"x": field_value})

    def test_combines_boolean_operators(self) -> None:
        boolean_cases: list[tuple[str, bool]] = [
            ("NOT x == 1", False),
            ("x == 1 AND y == 2", True),
            ("x == 1 AND y == 3", False),
            ("x == 0 OR y == 2", True),
            ("x == 0 OR y == 3", False),
        ]

        for source, expected_match in boolean_cases:
            with self.subTest(source=source):
                self.assertIs(evaluate_source(source, {"x": 1, "y": 2}), expected_match)

    def test_short_circuits_failing_right_operand(self) -> None:
        # Ordering a string against a number raises EvalError once evaluated.
        record = {"x": 1, "bad": "text"}
        short_circuit_cases: list[tuple[str, str, bool]] = [
            ("x == 0 AND bad < 1", "x == 1 AND bad < 1", False),
            ("x == 1 OR bad < 1", "x == 0 OR bad < 1", True),
        ]

        for skipped_source, evaluated_source, expected_match in short_circuit_cases:
            with self.subTest(source=skipped_source):
                self.assertIs(evaluate_source(skipped_source, record), expected_match)

                with self.assertRaises(EvalError):
                    evaluate_source(evaluated_source, record)


class CompiledFilterTests(unittest.TestCase):
    def test_compile_filter_exposes_source_and_ast(self) -> None:
        compiled_filter = compile_filter("x == 1")

        self.assertIsInstance(compiled_filter, CompiledFilter)
        self.assertEqual(compiled_filter.source, "x == 1")
        self.assertEqual(compiled_filter.ast, build_equality("x", 1))

    def test_matches_single_record(self) -> None:
        compiled_filter = compile_filter("age >= 18")

        self.assertIs(compiled_filter.matches({"age": 18}), True)
        self.assertIs(compiled_filter.matches({"age": 17}), False)

    def test_filter_records_keeps_matches_in_order(self) -> None:
        records = [{"id": 3}, {"id": 1}, {"id": 2}]

        # Pass an iterator to cover any iterable, not just lists.
        matching_records = compile_filter("id >= 2").filter_records(iter(records))

        self.assertEqual(matching_records, [{"id": 3}, {"id": 2}])


class DeepInputTests(unittest.TestCase):
    def test_handles_deep_and_long_expressions(self) -> None:
        deep_cases: list[tuple[str, str]] = [
            ("parentheses", "(" * NESTING_DEPTH + "x == 1" + ")" * NESTING_DEPTH),
            ("NOT chain", "NOT " * NESTING_DEPTH + "x == 1"),
            ("AND chain", " AND ".join(["x == 1"] * NESTING_DEPTH)),
        ]

        for case_name, source in deep_cases:
            with self.subTest(case_name):
                # Never compare or repr this AST: dataclass methods recurse.
                deep_expr: Expr = parse(source)

                # NESTING_DEPTH is even, so the NOT chain cancels out.
                self.assertIs(evaluate(deep_expr, {"x": 1}), True)
                self.assertIs(evaluate(deep_expr, {"x": 2}), False)


if __name__ == "__main__":
    unittest.main()
