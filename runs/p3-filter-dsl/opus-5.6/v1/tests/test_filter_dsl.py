"""Behavioral tests for the public API of the filter_dsl package."""

import unittest
from collections.abc import Iterator, Mapping
from dataclasses import FrozenInstanceError
from typing import Any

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

DEEP_NESTING_LEVELS = 30_000


def equals(field_name: str, number: int) -> ComparisonExpr:
    """Build the AST expected for `field_name == number`."""
    return ComparisonExpr(FieldRef((field_name,)), "==", Literal(number))


def evaluate_source(source: str, record: Mapping[str, Any]) -> bool:
    return evaluate(parse(source), record)


class ErrorTests(unittest.TestCase):
    def test_every_library_error_is_a_filter_error(self) -> None:
        for error_type in (LexError, ParseError, EvalError):
            with self.subTest(error_type=error_type.__name__):
                self.assertTrue(issubclass(error_type, FilterError))

    def test_errors_expose_their_constructor_arguments(self) -> None:
        lex_error = LexError("bad character", 3)
        parse_error = ParseError("bad token", 7)
        eval_error = EvalError("bad type")

        self.assertEqual((lex_error.message, lex_error.position), ("bad character", 3))
        self.assertEqual((parse_error.message, parse_error.position), ("bad token", 7))
        self.assertEqual(eval_error.message, "bad type")


class LexerTokenTests(unittest.TestCase):
    def test_every_token_type_has_its_value_and_position(self) -> None:
        source = "( ) [ ] , . == != < <= > >= AND OR NOT IN CONTAINS user_1 'text' 42 true null"

        tokens = tokenize(source)

        self.assertEqual(
            tokens,
            [
                Token(TokenType.LPAREN, "(", 0),
                Token(TokenType.RPAREN, ")", 2),
                Token(TokenType.LBRACKET, "[", 4),
                Token(TokenType.RBRACKET, "]", 6),
                Token(TokenType.COMMA, ",", 8),
                Token(TokenType.DOT, ".", 10),
                Token(TokenType.EQ, "==", 12),
                Token(TokenType.NEQ, "!=", 15),
                Token(TokenType.LT, "<", 18),
                Token(TokenType.LTE, "<=", 20),
                Token(TokenType.GT, ">", 23),
                Token(TokenType.GTE, ">=", 25),
                Token(TokenType.AND, "AND", 28),
                Token(TokenType.OR, "OR", 32),
                Token(TokenType.NOT, "NOT", 35),
                Token(TokenType.IN, "IN", 39),
                Token(TokenType.CONTAINS, "CONTAINS", 42),
                Token(TokenType.IDENT, "user_1", 51),
                Token(TokenType.STRING, "text", 58),
                Token(TokenType.NUMBER, "42", 65),
                Token(TokenType.BOOL, "true", 68),
                Token(TokenType.NULL, "null", 73),
                Token(TokenType.EOF, "", 77),
            ],
        )

    def test_empty_source_yields_only_eof(self) -> None:
        self.assertEqual(tokenize(""), [Token(TokenType.EOF, "", 0)])

    def test_all_whitespace_characters_are_skipped(self) -> None:
        self.assertEqual(
            tokenize(" \t\n\ra "),
            [Token(TokenType.IDENT, "a", 4), Token(TokenType.EOF, "", 6)],
        )

    def test_adjacent_tokens_need_no_whitespace(self) -> None:
        token_types = [token.type for token in tokenize("a.b>=-1")]

        self.assertEqual(
            token_types,
            [
                TokenType.IDENT,
                TokenType.DOT,
                TokenType.IDENT,
                TokenType.GTE,
                TokenType.NUMBER,
                TokenType.EOF,
            ],
        )

    def test_operator_keywords_match_any_case_and_keep_source_text(self) -> None:
        cases = [
            ("aNd", TokenType.AND),
            ("or", TokenType.OR),
            ("Not", TokenType.NOT),
            ("in", TokenType.IN),
            ("Contains", TokenType.CONTAINS),
        ]
        for source, token_type in cases:
            with self.subTest(source=source):
                self.assertEqual(tokenize(source)[0], Token(token_type, source, 0))

    def test_literal_keywords_match_any_case_and_normalize_to_lowercase(self) -> None:
        cases = [
            ("TRUE", TokenType.BOOL, "true"),
            ("False", TokenType.BOOL, "false"),
            ("NULL", TokenType.NULL, "null"),
        ]
        for source, token_type, normalized_text in cases:
            with self.subTest(source=source):
                self.assertEqual(tokenize(source)[0], Token(token_type, normalized_text, 0))

    def test_identifiers_may_start_with_a_keyword_or_underscore(self) -> None:
        for source in ("order", "INDEX", "nullable", "_private9"):
            with self.subTest(source=source):
                self.assertEqual(tokenize(source)[0], Token(TokenType.IDENT, source, 0))

    def test_strings_are_unquoted_and_unescaped(self) -> None:
        cases = [
            ("double quoted", '"abc"', "abc"),
            ("single quoted", "'abc'", "abc"),
            ("empty", "''", ""),
            ("other quote kind inside", "\"it's\"", "it's"),
            ("escaped backslash", r'"a\\b"', "a\\b"),
            ("escaped double quote", r'"a\"b"', 'a"b'),
            ("escaped single quote", r"'a\'b'", "a'b"),
            ("escaped newline", r'"a\nb"', "a\nb"),
            ("escaped tab", r'"a\tb"', "a\tb"),
            ("escaped backslash before n", r'"\\n"', "\\n"),
        ]
        for name, source, content in cases:
            with self.subTest(name):
                self.assertEqual(
                    tokenize(source),
                    [Token(TokenType.STRING, content, 0), Token(TokenType.EOF, "", len(source))],
                )

    def test_numbers_keep_their_source_text(self) -> None:
        for source in ("0", "42", "-7", "3.14", "-0.5"):
            with self.subTest(source=source):
                self.assertEqual(
                    tokenize(source),
                    [Token(TokenType.NUMBER, source, 0), Token(TokenType.EOF, "", len(source))],
                )


class LexerErrorTests(unittest.TestCase):
    def test_lex_errors_report_the_exact_position(self) -> None:
        cases = [
            ("unterminated double-quoted string", 'a == "abc', 5),
            ("unterminated single-quoted string", "a == 'abc\"", 5),
            ("backslash at end of input", 'a == "abc\\', 5),
            ("invalid escape", r'a == "ab\q"', 8),
            ("lone equals sign", "a = 1", 2),
            ("lone exclamation mark", "a ! 1", 2),
            ("lone minus", "a == -", 5),
            ("minus before a non-digit", "a == -b", 5),
            ("trailing dot", "a == 3.", 5),
            ("trailing dot on a negative number", "a == -3. ", 5),
            ("unexpected character", "a == 1 @", 7),
            ("non-ASCII letter", "a\u00e9 == 1", 1),
            ("non-ASCII digit", "a == \u0661", 5),
        ]
        for name, source, position in cases:
            with self.subTest(name):
                with self.assertRaises(LexError) as raised:
                    tokenize(source)

                self.assertEqual(raised.exception.position, position)


class ParserComparisonTests(unittest.TestCase):
    def test_comparison_operators_are_normalized(self) -> None:
        cases = [
            ("a == 1", "=="),
            ("a != 1", "!="),
            ("a < 1", "<"),
            ("a <= 1", "<="),
            ("a > 1", ">"),
            ("a >= 1", ">="),
            ("a CONTAINS 1", "contains"),
        ]
        for source, operator in cases:
            with self.subTest(source=source):
                self.assertEqual(
                    parse(source),
                    ComparisonExpr(FieldRef(("a",)), operator, Literal(1)),
                )

    def test_literals_convert_to_python_values_of_the_exact_type(self) -> None:
        cases = [
            ("a == 'text'", "text"),
            ("a == -7", -7),
            ("a == 1.0", 1.0),
            ("a == TRUE", True),
            ("a == false", False),
            ("a == null", None),
        ]
        for source, python_value in cases:
            with self.subTest(source=source):
                comparison = parse(source)

                self.assertEqual(
                    comparison,
                    ComparisonExpr(FieldRef(("a",)), "==", Literal(python_value)),
                )
                self.assertIs(type(comparison.value.value), type(python_value))

    def test_dotted_field_path(self) -> None:
        self.assertEqual(
            parse("user.address.city == 1"),
            ComparisonExpr(FieldRef(("user", "address", "city")), "==", Literal(1)),
        )

    def test_in_accepts_empty_and_non_empty_lists(self) -> None:
        cases = [
            ("a IN []", ()),
            ("a IN [1]", (Literal(1),)),
            ("a IN [1, 'x', null]", (Literal(1), Literal("x"), Literal(None))),
        ]
        for source, items in cases:
            with self.subTest(source=source):
                self.assertEqual(
                    parse(source),
                    ComparisonExpr(FieldRef(("a",)), "in", ListLiteral(items)),
                )

    def test_ast_nodes_are_immutable(self) -> None:
        comparison = parse("a == 1")

        with self.assertRaises(FrozenInstanceError):
            comparison.operator = "!="


class ParserBooleanTests(unittest.TestCase):
    def test_and_binds_tighter_than_or(self) -> None:
        self.assertEqual(
            parse("a == 1 or b == 2 and c == 3"),
            BinaryExpr(
                "OR",
                equals("a", 1),
                BinaryExpr("AND", equals("b", 2), equals("c", 3)),
            ),
        )

    def test_not_binds_tighter_than_and(self) -> None:
        self.assertEqual(
            parse("not a == 1 and b == 2"),
            BinaryExpr("AND", UnaryExpr("NOT", equals("a", 1)), equals("b", 2)),
        )

    def test_and_and_or_are_left_associative(self) -> None:
        for operator in ("AND", "OR"):
            with self.subTest(operator=operator):
                self.assertEqual(
                    parse(f"a == 1 {operator} b == 2 {operator} c == 3"),
                    BinaryExpr(
                        operator,
                        BinaryExpr(operator, equals("a", 1), equals("b", 2)),
                        equals("c", 3),
                    ),
                )

    def test_nested_parentheses_override_precedence(self) -> None:
        self.assertEqual(
            parse("NOT ((a == 1 OR (b == 2)) AND c == 3)"),
            UnaryExpr(
                "NOT",
                BinaryExpr(
                    "AND",
                    BinaryExpr("OR", equals("a", 1), equals("b", 2)),
                    equals("c", 3),
                ),
            ),
        )

    def test_chained_not_nests(self) -> None:
        self.assertEqual(
            parse("NOT NOT a == 1"),
            UnaryExpr("NOT", UnaryExpr("NOT", equals("a", 1))),
        )


class ParserErrorTests(unittest.TestCase):
    def test_parse_errors_report_the_offending_token_position(self) -> None:
        cases = [
            ("empty input", "", 0),
            ("whitespace-only input", "   ", 3),
            ("missing operator", "a", 1),
            ("missing field after dot", "a. == 1", 3),
            ("missing right-hand side", "a ==", 4),
            ("missing right-hand side before AND", "a == AND b == 1", 5),
            ("missing right operand", "a == 1 AND", 10),
            ("missing left operand", "OR a == 1", 0),
            ("list for ==", "x == [1]", 5),
            ("list for contains", "x contains [1]", 11),
            ("field as right-hand side", "x == y", 5),
            ("scalar for in", "x in 1", 5),
            ("nested list", "x in [[1]]", 6),
            ("trailing comma", "x in [1,]", 8),
            ("missing comma", "x in [1 2]", 8),
            ("unclosed bracket", "x in [1", 7),
            ("unclosed parenthesis", "(a == 1", 7),
            ("empty parentheses", "()", 1),
            ("unmatched closing parenthesis", "a == 1)", 6),
            ("trailing token", "a == 1 b", 7),
        ]
        for name, source, position in cases:
            with self.subTest(name):
                with self.assertRaises(ParseError) as raised:
                    parse(source)

                self.assertEqual(raised.exception.position, position)

    def test_integer_literal_beyond_the_conversion_limit_is_a_parse_error(self) -> None:
        with self.assertRaises(ParseError) as raised:
            parse("a == " + "9" * 5_000)

        self.assertEqual(raised.exception.position, 5)

    def test_lex_errors_propagate(self) -> None:
        with self.assertRaises(LexError):
            parse("a = 1")


class EvaluatorFieldResolutionTests(unittest.TestCase):
    def test_nested_field_lookup(self) -> None:
        record = {"user": {"address": {"city": "Paris"}}}

        self.assertIs(evaluate_source("user.address.city == 'Paris'", record), True)

    def test_missing_field_only_satisfies_not_equal(self) -> None:
        cases = [
            ("a == null", False),
            ("a == 1", False),
            ("a != null", True),
            ("a != 1", True),
            ("a < 1", False),
            ("a <= 1", False),
            ("a > 1", False),
            ("a >= 1", False),
            ("a in [null]", False),
            ("a contains 'x'", False),
        ]
        for source, matches in cases:
            with self.subTest(source=source):
                self.assertIs(evaluate_source(source, {}), matches)

    def test_path_through_a_non_mapping_is_missing(self) -> None:
        for parent in (None, "text", [1]):
            with self.subTest(parent=parent):
                self.assertIs(evaluate_source("a.b == null", {"a": parent}), False)

    def test_present_none_equals_null(self) -> None:
        self.assertIs(evaluate_source("a == null", {"a": None}), True)
        self.assertIs(evaluate_source("a != null", {"a": None}), False)


class EvaluatorEqualityTests(unittest.TestCase):
    def test_equality_keeps_bool_and_numbers_distinct(self) -> None:
        cases = [
            (True, "1", False),
            (False, "0", False),
            (True, "1.0", False),
            (1, "true", False),
            (0.0, "false", False),
            (True, "true", True),
            (1, "1.0", True),
            (1.0, "1", True),
            ("1", "1", False),
            ("x", "'x'", True),
        ]
        for field_value, literal, are_equal in cases:
            with self.subTest(field_value=field_value, literal=literal):
                record = {"a": field_value}

                self.assertIs(evaluate_source(f"a == {literal}", record), are_equal)
                self.assertIs(evaluate_source(f"a != {literal}", record), not are_equal)


class EvaluatorOrderingTests(unittest.TestCase):
    def test_numeric_ordering(self) -> None:
        cases = [
            ("a < 2", False),
            ("a < 2.5", True),
            ("a <= 2", True),
            ("a > 2", False),
            ("a > -1", True),
            ("a >= 2.0", True),
        ]
        for source, matches in cases:
            with self.subTest(source=source):
                self.assertIs(evaluate_source(source, {"a": 2}), matches)

    def test_string_ordering_is_lexicographic(self) -> None:
        cases = [
            ("a < 'c'", True),
            ("a <= 'b'", True),
            ("a > 'b'", False),
            ("a >= 'abc'", True),
        ]
        for source, matches in cases:
            with self.subTest(source=source):
                self.assertIs(evaluate_source(source, {"a": "b"}), matches)

    def test_ordering_unsupported_types_raises_eval_error(self) -> None:
        cases = [
            ("None field", None, "1"),
            ("bool field", True, "1"),
            ("list field", [1], "1"),
            ("dict field", {"b": 1}, "1"),
            ("string field against number", "1", "1"),
            ("number field against string", 1, "'1'"),
            ("number field against bool", 1, "true"),
            ("None field against null", None, "null"),
            ("bool field against bool", True, "false"),
        ]
        for name, field_value, literal in cases:
            with self.subTest(name):
                with self.assertRaises(EvalError):
                    evaluate_source(f"a < {literal}", {"a": field_value})


class EvaluatorMembershipTests(unittest.TestCase):
    def test_in_uses_strict_equality(self) -> None:
        cases = [
            (2, "[1, 2]", True),
            (3, "[1, 2]", False),
            (1, "[1.0]", True),
            (True, "[1, 1.0]", False),
            (0, "[false]", False),
            (None, "[null]", True),
            (1, "[]", False),
        ]
        for field_value, list_source, matches in cases:
            with self.subTest(field_value=field_value, list_source=list_source):
                self.assertIs(
                    evaluate_source(f"a in {list_source}", {"a": field_value}),
                    matches,
                )


class EvaluatorContainmentTests(unittest.TestCase):
    def test_string_contains_substring(self) -> None:
        self.assertIs(evaluate_source("a contains 'ell'", {"a": "hello"}), True)
        self.assertIs(evaluate_source("a contains 'xyz'", {"a": "hello"}), False)

    def test_string_contains_non_string_raises_eval_error(self) -> None:
        with self.assertRaises(EvalError):
            evaluate_source("a contains 1", {"a": "123"})

    def test_sequence_contains_uses_strict_equality(self) -> None:
        cases = [
            (["x", "y"], "'y'", True),
            (("x", "y"), "'y'", True),
            (["xy"], "'y'", False),
            ([1], "1.0", True),
            ([1], "true", False),
            ((False,), "0", False),
            ([None], "null", True),
            ([], "null", False),
        ]
        for field_value, literal, matches in cases:
            with self.subTest(field_value=field_value, literal=literal):
                self.assertIs(
                    evaluate_source(f"a contains {literal}", {"a": field_value}),
                    matches,
                )

    def test_contains_on_unsupported_field_types_raises_eval_error(self) -> None:
        for field_value in (1, True, None, {"x": 1}):
            with self.subTest(field_value=field_value):
                with self.assertRaises(EvalError):
                    evaluate_source("a contains 'x'", {"a": field_value})


class EvaluatorBooleanTests(unittest.TestCase):
    def test_boolean_operators_combine_operands(self) -> None:
        cases = [
            ("a == 1 AND b == 2", True),
            ("a == 1 AND b == 0", False),
            ("a == 0 OR b == 2", True),
            ("a == 0 OR b == 0", False),
            ("NOT a == 1", False),
            ("NOT a == 0", True),
        ]
        for source, matches in cases:
            with self.subTest(source=source):
                self.assertIs(evaluate_source(source, {"a": 1, "b": 2}), matches)

    def test_short_circuit_skips_a_failing_right_operand(self) -> None:
        cases = [
            ("a == 0 AND b < 1", False),
            ("a == 1 OR b < 1", True),
        ]
        for source, matches in cases:
            with self.subTest(source=source):
                self.assertIs(evaluate_source(source, {"a": 1, "b": None}), matches)

    def test_right_operand_error_surfaces_without_short_circuit(self) -> None:
        for source in ("a == 1 AND b < 1", "a == 0 OR b < 1"):
            with self.subTest(source=source):
                with self.assertRaises(EvalError):
                    evaluate_source(source, {"a": 1, "b": None})


class CompiledFilterTests(unittest.TestCase):
    def test_compile_filter_exposes_source_and_ast(self) -> None:
        compiled = compile_filter("a == 1")

        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, "a == 1")
        self.assertEqual(compiled.ast, equals("a", 1))

    def test_compiled_filter_is_immutable(self) -> None:
        compiled = compile_filter("a == 1")

        with self.assertRaises(FrozenInstanceError):
            compiled.source = "a == 2"

    def test_compile_filter_rejects_invalid_source(self) -> None:
        with self.assertRaises(ParseError):
            compile_filter("a ==")

    def test_matches_is_reusable_across_records(self) -> None:
        compiled = compile_filter("age >= 18 AND role in ['admin']")

        self.assertIs(compiled.matches({"age": 30, "role": "admin"}), True)
        self.assertIs(compiled.matches({"age": 10, "role": "admin"}), False)

    def test_filter_records_keeps_matching_records_in_order(self) -> None:
        first_adult = {"name": "Ann", "age": 40}
        minor = {"name": "Bob", "age": 9}
        second_adult = {"name": "Cid", "age": 18}

        adults = compile_filter("age >= 18").filter_records([first_adult, minor, second_adult])

        self.assertIsInstance(adults, list)
        self.assertEqual(len(adults), 2)
        self.assertIs(adults[0], first_adult)
        self.assertIs(adults[1], second_adult)

    def test_filter_records_accepts_a_one_shot_iterable(self) -> None:
        records: Iterator[dict[str, int]] = ({"a": number} for number in range(4))

        self.assertEqual(compile_filter("a > 1").filter_records(records), [{"a": 2}, {"a": 3}])

    def test_filter_records_propagates_eval_error(self) -> None:
        with self.assertRaises(EvalError):
            compile_filter("a > 1").filter_records([{"a": 2}, {"a": None}])


class CompiledFilterDeepInputTests(unittest.TestCase):
    """Deep ASTs are only matched: comparing or printing them would recurse."""

    def test_long_and_chain(self) -> None:
        compiled = compile_filter(" AND ".join(["a == 1"] * DEEP_NESTING_LEVELS))

        self.assertIs(compiled.matches({"a": 1}), True)
        self.assertIs(compiled.matches({"a": 2}), False)

    def test_deeply_nested_parentheses(self) -> None:
        compiled = compile_filter("(" * DEEP_NESTING_LEVELS + "a == 1" + ")" * DEEP_NESTING_LEVELS)

        self.assertIs(compiled.matches({"a": 1}), True)
        self.assertIs(compiled.matches({"a": 2}), False)

    def test_long_not_chain(self) -> None:
        odd_not_count = DEEP_NESTING_LEVELS + 1

        compiled = compile_filter("NOT " * odd_not_count + "a == 1")

        self.assertIs(compiled.matches({"a": 1}), False)
        self.assertIs(compiled.matches({"a": 2}), True)


if __name__ == "__main__":
    unittest.main()
