"""Tests for the public filter DSL API."""

from __future__ import annotations

import unittest
from collections.abc import Mapping
from typing import Any

from filter_dsl import (
    BinaryExpr,
    ComparisonExpr,
    EvalError,
    FieldRef,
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

DEEP_TERM_COUNT = 50_000


def build_equality_expr(field_name: str, literal_value: str | int | float | bool | None) -> ComparisonExpr:
    return ComparisonExpr(FieldRef((field_name,)), "==", Literal(literal_value))


def evaluate_filter_source(filter_source: str, record: Mapping[str, Any]) -> bool:
    return evaluate(parse(filter_source), record)


# Lexer


class TokenizeSymbolTests(unittest.TestCase):
    def test_operators_and_punctuation_map_to_token_types(self) -> None:
        expected_type_by_symbol: dict[str, TokenType] = {
            "(": TokenType.LPAREN,
            ")": TokenType.RPAREN,
            "[": TokenType.LBRACKET,
            "]": TokenType.RBRACKET,
            ",": TokenType.COMMA,
            ".": TokenType.DOT,
            "==": TokenType.EQ,
            "!=": TokenType.NEQ,
            "<": TokenType.LT,
            "<=": TokenType.LTE,
            ">": TokenType.GT,
            ">=": TokenType.GTE,
        }

        for symbol, expected_type in expected_type_by_symbol.items():
            with self.subTest(symbol=symbol):
                symbol_token = tokenize(symbol)[0]

                self.assertEqual(symbol_token, Token(expected_type, symbol, 0))

    def test_whitespace_is_skipped_and_positions_are_source_offsets(self) -> None:
        tokens = tokenize(" \tage\r\n>= 18 ")

        self.assertEqual(
            tokens,
            [
                Token(TokenType.IDENT, "age", 2),
                Token(TokenType.GTE, ">=", 7),
                Token(TokenType.NUMBER, "18", 10),
                Token(TokenType.EOF, "", 13),
            ],
        )

    def test_empty_source_yields_only_eof(self) -> None:
        self.assertEqual(tokenize(""), [Token(TokenType.EOF, "", 0)])


class TokenizeWordTests(unittest.TestCase):
    def test_operator_keywords_are_case_insensitive(self) -> None:
        expected_type_by_word: dict[str, TokenType] = {
            "AND": TokenType.AND,
            "or": TokenType.OR,
            "Not": TokenType.NOT,
            "iN": TokenType.IN,
            "Contains": TokenType.CONTAINS,
        }

        for word, expected_type in expected_type_by_word.items():
            with self.subTest(word=word):
                keyword_token = tokenize(word)[0]

                self.assertIs(keyword_token.type, expected_type)

    def test_literal_keywords_are_normalized_to_lowercase(self) -> None:
        expected_token_by_word: dict[str, Token] = {
            "TRUE": Token(TokenType.BOOL, "true", 0),
            "False": Token(TokenType.BOOL, "false", 0),
            "NULL": Token(TokenType.NULL, "null", 0),
        }

        for word, expected_token in expected_token_by_word.items():
            with self.subTest(word=word):
                self.assertEqual(tokenize(word)[0], expected_token)

    def test_identifiers_keep_their_text(self) -> None:
        for identifier in ("_private", "userName2", "android"):
            with self.subTest(identifier=identifier):
                self.assertEqual(tokenize(identifier)[0], Token(TokenType.IDENT, identifier, 0))


class TokenizeStringTests(unittest.TestCase):
    def test_string_content_is_unquoted_and_unescaped(self) -> None:
        expected_content_by_source: dict[str, str] = {
            '"double"': "double",
            "'single'": "single",
            "''": "",
            "\"it's\"": "it's",
            r'"a\\b"': "a\\b",
            r'"a\"b"': 'a"b',
            r"'a\'b'": "a'b",
            r'"a\nb"': "a\nb",
            r'"a\tb"': "a\tb",
        }

        for string_source, expected_content in expected_content_by_source.items():
            with self.subTest(string_source=string_source):
                self.assertEqual(tokenize(string_source)[0], Token(TokenType.STRING, expected_content, 0))


class TokenizeNumberTests(unittest.TestCase):
    def test_numbers_keep_their_source_text(self) -> None:
        for number_text in ("0", "42", "-7", "3.14", "-0.5"):
            with self.subTest(number_text=number_text):
                self.assertEqual(tokenize(number_text)[0], Token(TokenType.NUMBER, number_text, 0))


class TokenizeErrorTests(unittest.TestCase):
    def test_lex_errors_report_exact_position(self) -> None:
        error_cases: list[tuple[str, str, int]] = [
            ("unterminated string", 'x == "abc', 5),
            ("source ending after backslash", 'x == "abc\\', 5),
            ("invalid escape", r'x == "a\q"', 7),
            ("lone equals", "x = 1", 2),
            ("lone bang", "x ! 1", 2),
            ("lone minus", "x == -", 5),
            ("trailing dot", "x == 3.", 6),
            ("unexpected character", "x == @", 5),
            ("non-ASCII letter", "x == \u00e9", 5),
            ("non-ASCII digit", "x == \u0663", 5),
        ]

        for case_name, invalid_source, expected_position in error_cases:
            with self.subTest(case_name):
                with self.assertRaises(LexError) as raised:
                    tokenize(invalid_source)

                self.assertEqual(raised.exception.position, expected_position)


# Parser


class ParseComparisonTests(unittest.TestCase):
    def test_comparison_operators_are_normalized(self) -> None:
        expected_operator_by_source: dict[str, str] = {
            "x == 1": "==",
            "x != 1": "!=",
            "x < 1": "<",
            "x <= 1": "<=",
            "x > 1": ">",
            "x >= 1": ">=",
            "x CONTAINS 1": "contains",
        }

        for comparison_source, expected_operator in expected_operator_by_source.items():
            with self.subTest(comparison_source=comparison_source):
                self.assertEqual(
                    parse(comparison_source),
                    ComparisonExpr(FieldRef(("x",)), expected_operator, Literal(1)),
                )

    def test_literals_convert_to_typed_python_values(self) -> None:
        expected_value_by_literal: dict[str, str | int | float | bool | None] = {
            "'text'": "text",
            "-7": -7,
            "2.0": 2.0,
            "true": True,
            "false": False,
            "null": None,
        }

        for literal_source, expected_value in expected_value_by_literal.items():
            with self.subTest(literal_source=literal_source):
                comparison = parse(f"x == {literal_source}")

                self.assertEqual(comparison, build_equality_expr("x", expected_value))
                self.assertIs(type(comparison.value.value), type(expected_value))

    def test_integer_literal_beyond_int_string_limit_is_exact(self) -> None:
        comparison = parse("x == 1" + "0" * 4999)

        # A boolean assertion avoids formatting the huge integer on failure.
        self.assertTrue(comparison.value.value == 10**4999)

    def test_dotted_field_path_is_split_into_segments(self) -> None:
        comparison = parse("user.address.city == 'Oslo'")

        self.assertEqual(comparison.field, FieldRef(("user", "address", "city")))


class ParseMembershipTests(unittest.TestCase):
    def test_empty_list(self) -> None:
        self.assertEqual(parse("x IN []"), ComparisonExpr(FieldRef(("x",)), "in", ListLiteral(())))

    def test_non_empty_list_preserves_item_order(self) -> None:
        membership = parse("x in [1, 'two', null]")

        expected_list = ListLiteral((Literal(1), Literal("two"), Literal(None)))
        self.assertEqual(membership, ComparisonExpr(FieldRef(("x",)), "in", expected_list))


class ParseBooleanExpressionTests(unittest.TestCase):
    def test_not_binds_tighter_than_and_which_binds_tighter_than_or(self) -> None:
        expr = parse("a == 1 or not b == 2 and c == 3")

        expected_expr = BinaryExpr(
            "OR",
            build_equality_expr("a", 1),
            BinaryExpr(
                "AND",
                UnaryExpr("NOT", build_equality_expr("b", 2)),
                build_equality_expr("c", 3),
            ),
        )
        self.assertEqual(expr, expected_expr)

    def test_and_and_or_are_left_associative(self) -> None:
        for operator in ("AND", "OR"):
            with self.subTest(operator=operator):
                expr = parse(f"a == 1 {operator} b == 2 {operator} c == 3")

                expected_left = BinaryExpr(operator, build_equality_expr("a", 1), build_equality_expr("b", 2))
                self.assertEqual(expr, BinaryExpr(operator, expected_left, build_equality_expr("c", 3)))

    def test_nested_parentheses_override_precedence(self) -> None:
        expr = parse("a == 1 AND ((b == 2 OR (c == 3)))")

        expected_right = BinaryExpr("OR", build_equality_expr("b", 2), build_equality_expr("c", 3))
        self.assertEqual(expr, BinaryExpr("AND", build_equality_expr("a", 1), expected_right))

    def test_chained_not_nests_unary_expressions(self) -> None:
        expr = parse("NOT NOT a == 1")

        self.assertEqual(expr, UnaryExpr("NOT", UnaryExpr("NOT", build_equality_expr("a", 1))))


class ParseErrorTests(unittest.TestCase):
    def test_parse_errors_report_offending_token_position(self) -> None:
        error_cases: list[tuple[str, str, int]] = [
            ("empty input", "", 0),
            ("whitespace-only input", "  ", 2),
            ("missing comparison operator", "x 1", 2),
            ("missing right-hand side", "x ==", 4),
            ("missing operand after AND", "x == 1 AND", 10),
            ("missing path segment", "x. == 1", 3),
            ("list for equality", "x == [1]", 5),
            ("scalar for membership", "x in 1", 5),
            ("field as right-hand side", "x == y", 5),
            ("trailing comma", "x in [1,]", 8),
            ("unclosed parenthesis", "(x == 1", 7),
            ("unclosed bracket", "x in [1", 7),
            ("trailing token", "x == 1 y", 7),
            ("unmatched closing parenthesis", "x == 1)", 6),
        ]

        for case_name, invalid_source, expected_position in error_cases:
            with self.subTest(case_name):
                with self.assertRaises(ParseError) as raised:
                    parse(invalid_source)

                self.assertEqual(raised.exception.position, expected_position)


# Evaluator


class EvaluateFieldResolutionTests(unittest.TestCase):
    def test_nested_field_lookup(self) -> None:
        record = {"user": {"address": {"city": "Oslo"}}}

        self.assertTrue(evaluate_filter_source("user.address.city == 'Oslo'", record))

    def test_missing_field_only_satisfies_not_equal(self) -> None:
        expected_result_by_source: dict[str, bool] = {
            "absent == null": False,
            "absent != null": True,
            "absent != 1": True,
            "absent < 1": False,
            "absent <= 1": False,
            "absent > 1": False,
            "absent >= 1": False,
            "absent in [null]": False,
            "absent contains 'a'": False,
        }

        for filter_source, expected_result in expected_result_by_source.items():
            with self.subTest(filter_source=filter_source):
                self.assertIs(evaluate_filter_source(filter_source, {}), expected_result)

    def test_path_through_non_mapping_is_missing(self) -> None:
        self.assertFalse(evaluate_filter_source("user.name == null", {"user": None}))

    def test_present_none_equals_null(self) -> None:
        record = {"x": None}

        self.assertTrue(evaluate_filter_source("x == null", record))
        self.assertFalse(evaluate_filter_source("x != null", record))


class EvaluateEqualityTests(unittest.TestCase):
    def test_equality_separates_bool_from_numbers(self) -> None:
        equality_cases: list[tuple[Any, str, bool]] = [
            (True, "1", False),
            (True, "1.0", False),
            (False, "0", False),
            (1, "true", False),
            (True, "true", True),
            (1, "1.0", True),
            ("1", "1", False),
        ]

        for field_value, literal_source, expected_equal in equality_cases:
            with self.subTest(field_value=field_value, literal_source=literal_source):
                record = {"x": field_value}

                self.assertIs(evaluate_filter_source(f"x == {literal_source}", record), expected_equal)
                self.assertIs(evaluate_filter_source(f"x != {literal_source}", record), not expected_equal)


class EvaluateOrderingTests(unittest.TestCase):
    def test_numbers_and_strings_are_ordered(self) -> None:
        ordering_cases: list[tuple[Any, str, bool]] = [
            (1, "x < 1.5", True),
            (2, "x < 2", False),
            (2, "x <= 2", True),
            (3, "x <= 2", False),
            (2.5, "x > 2", True),
            (2, "x > 2", False),
            (2, "x >= 2", True),
            (1, "x >= 2", False),
            ("apple", "x < 'banana'", True),
            ("apple", "x >= 'banana'", False),
        ]

        for field_value, filter_source, expected_result in ordering_cases:
            with self.subTest(field_value=field_value, filter_source=filter_source):
                self.assertIs(evaluate_filter_source(filter_source, {"x": field_value}), expected_result)

    def test_unorderable_operands_raise_eval_error(self) -> None:
        invalid_cases: list[tuple[Any, str]] = [
            (None, "x < 1"),
            (None, "x <= null"),
            (True, "x > 0"),
            (1, "x >= true"),
            ("1", "x < 1"),
            (1, "x < '1'"),
            ([1], "x < 1"),
            ({"y": 1}, "x < 1"),
        ]

        for field_value, filter_source in invalid_cases:
            with self.subTest(field_value=field_value, filter_source=filter_source):
                with self.assertRaises(EvalError):
                    evaluate_filter_source(filter_source, {"x": field_value})


class EvaluateMembershipTests(unittest.TestCase):
    def test_membership_uses_strict_equality(self) -> None:
        membership_cases: list[tuple[Any, str, bool]] = [
            (2, "x in [1, 2.0]", True),
            (3, "x in [1, 2]", False),
            (True, "x in [1, 1.0]", False),
            (None, "x in [null]", True),
            (1, "x in []", False),
        ]

        for field_value, filter_source, expected_result in membership_cases:
            with self.subTest(field_value=field_value, filter_source=filter_source):
                self.assertIs(evaluate_filter_source(filter_source, {"x": field_value}), expected_result)


class EvaluateContainmentTests(unittest.TestCase):
    def test_string_contains_substring(self) -> None:
        record = {"title": "senior engineer"}

        self.assertTrue(evaluate_filter_source("title contains 'engine'", record))
        self.assertFalse(evaluate_filter_source("title contains 'manager'", record))

    def test_sequence_contains_uses_strict_equality(self) -> None:
        containment_cases: list[tuple[list[Any] | tuple[Any, ...], str, bool]] = [
            (["a", "b"], "x contains 'b'", True),
            (("a", "b"), "x contains 'b'", True),
            ([1], "x contains 1.0", True),
            ([True], "x contains 1", False),
        ]

        for field_value, filter_source, expected_result in containment_cases:
            with self.subTest(field_value=field_value, filter_source=filter_source):
                self.assertIs(evaluate_filter_source(filter_source, {"x": field_value}), expected_result)

    def test_unsupported_containment_operands_raise_eval_error(self) -> None:
        invalid_cases: list[tuple[Any, str]] = [
            ("a1", "x contains 1"),
            (1, "x contains 1"),
            (True, "x contains true"),
            (None, "x contains null"),
            ({"a": 1}, "x contains 'a'"),
        ]

        for field_value, filter_source in invalid_cases:
            with self.subTest(field_value=field_value, filter_source=filter_source):
                with self.assertRaises(EvalError):
                    evaluate_filter_source(filter_source, {"x": field_value})


class EvaluateBooleanLogicTests(unittest.TestCase):
    def test_boolean_operators_combine_operand_results(self) -> None:
        record = {"x": 1}
        expected_result_by_source: dict[str, bool] = {
            "NOT x == 1": False,
            "NOT x == 2": True,
            "x == 1 AND x == 1": True,
            "x == 1 AND x == 2": False,
            "x == 2 OR x == 1": True,
            "x == 2 OR x == 3": False,
        }

        for filter_source, expected_result in expected_result_by_source.items():
            with self.subTest(filter_source=filter_source):
                self.assertIs(evaluate_filter_source(filter_source, record), expected_result)

    def test_and_skips_failing_right_operand_when_left_is_false(self) -> None:
        record = {"x": 1, "invalid": None}

        self.assertFalse(evaluate_filter_source("x == 2 AND invalid < 1", record))

    def test_or_skips_failing_right_operand_when_left_is_true(self) -> None:
        record = {"x": 1, "invalid": None}

        self.assertTrue(evaluate_filter_source("x == 1 OR invalid < 1", record))

    def test_right_operand_is_evaluated_when_left_is_not_decisive(self) -> None:
        record = {"x": 1, "invalid": None}

        for filter_source in ("x == 1 AND invalid < 1", "x == 2 OR invalid < 1"):
            with self.subTest(filter_source=filter_source):
                with self.assertRaises(EvalError):
                    evaluate_filter_source(filter_source, record)


class EvaluateDeepExpressionTests(unittest.TestCase):
    def test_long_and_chain(self) -> None:
        and_chain_source = " AND ".join(["x == 1"] * DEEP_TERM_COUNT)

        is_match = evaluate_filter_source(and_chain_source, {"x": 1})

        self.assertTrue(is_match)

    def test_deeply_nested_parentheses(self) -> None:
        nested_source = "(" * DEEP_TERM_COUNT + "x == 1" + ")" * DEEP_TERM_COUNT

        is_match = evaluate_filter_source(nested_source, {"x": 1})

        self.assertTrue(is_match)

    def test_long_not_chain(self) -> None:
        odd_not_count = DEEP_TERM_COUNT + 1
        not_chain_source = "NOT " * odd_not_count + "x == 1"

        is_match = evaluate_filter_source(not_chain_source, {"x": 1})

        self.assertFalse(is_match)


# Compiled filter


class CompiledFilterTests(unittest.TestCase):
    def test_compile_filter_exposes_source_and_ast(self) -> None:
        compiled_filter = compile_filter("age >= 18")

        self.assertEqual(compiled_filter.source, "age >= 18")
        self.assertEqual(compiled_filter.ast, ComparisonExpr(FieldRef(("age",)), ">=", Literal(18)))

    def test_compile_filter_rejects_invalid_source(self) -> None:
        with self.assertRaises(ParseError):
            compile_filter("age >=")

    def test_matches_evaluates_one_record(self) -> None:
        compiled_filter = compile_filter("age >= 18")

        self.assertIs(compiled_filter.matches({"age": 18}), True)
        self.assertIs(compiled_filter.matches({"age": 17}), False)

    def test_filter_records_keeps_matching_records_in_order_from_any_iterable(self) -> None:
        compiled_filter = compile_filter("age >= 18")
        records = [{"age": 40}, {"age": 10}, {"age": 18}]

        matching_records = compiled_filter.filter_records(record for record in records)

        self.assertEqual(matching_records, [{"age": 40}, {"age": 18}])


if __name__ == "__main__":
    unittest.main()
