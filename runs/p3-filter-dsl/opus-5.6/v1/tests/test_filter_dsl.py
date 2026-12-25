"""Tests for the filter DSL, exercised through its public API."""

import unittest
from collections.abc import Mapping
from dataclasses import FrozenInstanceError
from types import MappingProxyType
from typing import Any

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

DEEP_NESTING = 50_000


def equals(field_name: str, expected: str | int | float | bool | None) -> ComparisonExpr:
    """Build the AST of a single-segment equality comparison."""
    return ComparisonExpr(FieldRef((field_name,)), "==", Literal(expected))


def evaluate_source(source: str, record: Mapping[str, Any]) -> bool:
    return evaluate(parse(source), record)


class PackageTests(unittest.TestCase):
    def test_exports_every_public_symbol(self) -> None:
        expected_names = {
            "FilterError", "LexError", "ParseError", "EvalError",
            "TokenType", "Token", "tokenize",
            "FieldRef", "Literal", "ListLiteral",
            "ComparisonExpr", "UnaryExpr", "BinaryExpr", "Expr",
            "parse", "evaluate", "CompiledFilter", "compile_filter",
        }

        exported_names = set(filter_dsl.__all__)

        self.assertEqual(exported_names, expected_names)
        for name in expected_names:
            self.assertTrue(hasattr(filter_dsl, name), name)

    def test_errors_share_a_base_class_and_expose_their_details(self) -> None:
        lex_error = LexError("bad character", 3)
        parse_error = ParseError("bad token", 4)
        eval_error = EvalError("bad operand")

        self.assertIsInstance(lex_error, FilterError)
        self.assertEqual((lex_error.message, lex_error.position), ("bad character", 3))
        self.assertIsInstance(parse_error, FilterError)
        self.assertEqual((parse_error.message, parse_error.position), ("bad token", 4))
        self.assertIsInstance(eval_error, FilterError)
        self.assertEqual(eval_error.message, "bad operand")


class LexerTokenTests(unittest.TestCase):
    def assert_single_token(
        self, source: str, expected_type: TokenType, expected_text: str
    ) -> None:
        tokens = tokenize(source)

        self.assertEqual(
            tokens,
            [
                Token(expected_type, expected_text, 0),
                Token(TokenType.EOF, "", len(source)),
            ],
        )

    def test_symbols(self) -> None:
        cases: list[tuple[str, TokenType]] = [
            ("(", TokenType.LPAREN),
            (")", TokenType.RPAREN),
            ("[", TokenType.LBRACKET),
            ("]", TokenType.RBRACKET),
            (",", TokenType.COMMA),
            (".", TokenType.DOT),
            ("==", TokenType.EQ),
            ("!=", TokenType.NEQ),
            ("<", TokenType.LT),
            ("<=", TokenType.LTE),
            (">", TokenType.GT),
            (">=", TokenType.GTE),
        ]

        for source, expected_type in cases:
            with self.subTest(source=source):
                self.assert_single_token(source, expected_type, source)

    def test_operator_keywords_ignore_case_and_keep_source_text(self) -> None:
        cases: list[tuple[str, TokenType]] = [
            ("AND", TokenType.AND),
            ("and", TokenType.AND),
            ("Or", TokenType.OR),
            ("nOt", TokenType.NOT),
            ("In", TokenType.IN),
            ("Contains", TokenType.CONTAINS),
        ]

        for source, expected_type in cases:
            with self.subTest(source=source):
                self.assert_single_token(source, expected_type, source)

    def test_literal_keywords_ignore_case_and_are_lowercased(self) -> None:
        cases: list[tuple[str, TokenType, str]] = [
            ("true", TokenType.BOOL, "true"),
            ("TRUE", TokenType.BOOL, "true"),
            ("False", TokenType.BOOL, "false"),
            ("Null", TokenType.NULL, "null"),
        ]

        for source, expected_type, expected_text in cases:
            with self.subTest(source=source):
                self.assert_single_token(source, expected_type, expected_text)

    def test_identifiers(self) -> None:
        for source in ("name", "_", "_private9", "CamelCase", "android", "in_stock"):
            with self.subTest(source=source):
                self.assert_single_token(source, TokenType.IDENT, source)

    def test_numbers_keep_source_text(self) -> None:
        for source in ("0", "42", "-7", "3.14", "-0.5"):
            with self.subTest(source=source):
                self.assert_single_token(source, TokenType.NUMBER, source)

    def test_strings_are_unquoted_and_unescaped(self) -> None:
        cases: list[tuple[str, str]] = [
            ('""', ""),
            ('"plain"', "plain"),
            ("'plain'", "plain"),
            ("\"it's\"", "it's"),
            ("'say \"hi\"'", 'say "hi"'),
            (r'"a\\b"', "a\\b"),
            (r'"a\"b"', 'a"b'),
            (r"'a\'b'", "a'b"),
            (r'"a\'b"', "a'b"),
            (r'"a\nb"', "a\nb"),
            (r'"a\tb"', "a\tb"),
            (r'"\\n"', "\\n"),
            ('"caf\xe9 AND"', "caf\xe9 AND"),
        ]

        for source, expected_text in cases:
            with self.subTest(source=source):
                self.assert_single_token(source, TokenType.STRING, expected_text)

    def test_empty_source_yields_only_eof(self) -> None:
        tokens = tokenize("")

        self.assertEqual(tokens, [Token(TokenType.EOF, "", 0)])

    def test_whitespace_is_skipped_and_positions_are_source_offsets(self) -> None:
        source = " a.b\t>=\r\n'x' "

        tokens = tokenize(source)

        self.assertEqual(
            tokens,
            [
                Token(TokenType.IDENT, "a", 1),
                Token(TokenType.DOT, ".", 2),
                Token(TokenType.IDENT, "b", 3),
                Token(TokenType.GTE, ">=", 5),
                Token(TokenType.STRING, "x", 9),
                Token(TokenType.EOF, "", 13),
            ],
        )

    def test_tokens_do_not_need_separating_whitespace(self) -> None:
        tokens = tokenize("a<-1")

        self.assertEqual(
            tokens,
            [
                Token(TokenType.IDENT, "a", 0),
                Token(TokenType.LT, "<", 1),
                Token(TokenType.NUMBER, "-1", 2),
                Token(TokenType.EOF, "", 4),
            ],
        )


class LexerErrorTests(unittest.TestCase):
    def assert_lex_errors(self, cases: list[tuple[str, int]]) -> None:
        for source, expected_position in cases:
            with self.subTest(source=source):
                with self.assertRaises(LexError) as caught:
                    tokenize(source)

                self.assertEqual(caught.exception.position, expected_position)

    def test_unterminated_string_points_at_opening_quote(self) -> None:
        self.assert_lex_errors(
            [
                ('x == "abc', 5),
                ("x == 'abc\"", 5),
                (r'x == "abc\"', 5),
                ('x == "abc\\', 5),
            ]
        )

    def test_invalid_escape_points_at_backslash(self) -> None:
        self.assert_lex_errors([(r'x == "a\qb"', 7), (r"x == '\r'", 6)])

    def test_incomplete_operator_points_at_its_character(self) -> None:
        self.assert_lex_errors([("x = 1", 2), ("x ! 1", 2), ("x =", 2), ("x !", 2)])

    def test_lone_minus_points_at_minus(self) -> None:
        self.assert_lex_errors([("x == -", 5), ("x == -a", 5), ("x == -.5", 5)])

    def test_trailing_dot_in_number_points_at_dot(self) -> None:
        self.assert_lex_errors([("3.", 1), ("x == -3. ", 7), ("x == 3.a", 6)])

    def test_unexpected_character_points_at_itself(self) -> None:
        self.assert_lex_errors(
            [
                ("x @ 1", 2),
                ("x == 1 & y == 2", 7),
                ("na\xefve == 1", 2),
                ("x == \N{ARABIC-INDIC DIGIT THREE}", 5),
                ("x == 1\N{ARABIC-INDIC DIGIT THREE}", 6),
                ("x\N{NO-BREAK SPACE}== 1", 1),
            ]
        )


class ParserComparisonTests(unittest.TestCase):
    def test_operators_are_normalized(self) -> None:
        cases: list[tuple[str, str]] = [
            ("==", "=="),
            ("!=", "!="),
            ("<", "<"),
            ("<=", "<="),
            (">", ">"),
            (">=", ">="),
            ("CONTAINS", "contains"),
        ]

        for source_operator, expected_operator in cases:
            with self.subTest(operator=source_operator):
                expr = parse(f"x {source_operator} 1")

                self.assertEqual(
                    expr, ComparisonExpr(FieldRef(("x",)), expected_operator, Literal(1))
                )

    def test_literals_become_python_values_of_the_matching_type(self) -> None:
        cases: list[tuple[str, str | int | float | bool | None]] = [
            ("'text'", "text"),
            ("42", 42),
            ("-7", -7),
            ("1.0", 1.0),
            ("-0.5", -0.5),
            ("TRUE", True),
            ("false", False),
            ("null", None),
        ]

        for source_literal, expected_value in cases:
            with self.subTest(literal=source_literal):
                expr = parse(f"x == {source_literal}")

                self.assertEqual(expr, equals("x", expected_value))
                # Equality alone cannot tell 1, 1.0 and True apart.
                self.assertIs(type(expr.value.value), type(expected_value))

    def test_dotted_field_path(self) -> None:
        expr = parse("user.address.city == 'Paris'")

        self.assertEqual(
            expr,
            ComparisonExpr(FieldRef(("user", "address", "city")), "==", Literal("Paris")),
        )

    def test_in_accepts_lists_of_literals(self) -> None:
        cases: list[tuple[str, tuple[Literal, ...]]] = [
            ("[]", ()),
            ("[1]", (Literal(1),)),
            ("['a', 2.5, null]", (Literal("a"), Literal(2.5), Literal(None))),
        ]

        for source_list, expected_items in cases:
            with self.subTest(list=source_list):
                expr = parse(f"x IN {source_list}")

                self.assertEqual(
                    expr, ComparisonExpr(FieldRef(("x",)), "in", ListLiteral(expected_items))
                )

    def test_ast_nodes_are_immutable(self) -> None:
        expr = parse("x == 1")

        with self.assertRaises(FrozenInstanceError):
            setattr(expr, "operator", "!=")


class ParserBooleanTests(unittest.TestCase):
    def test_and_binds_tighter_than_or(self) -> None:
        expr = parse("a == 1 or b == 2 and c == 3")

        self.assertEqual(
            expr,
            BinaryExpr(
                "OR", equals("a", 1), BinaryExpr("AND", equals("b", 2), equals("c", 3))
            ),
        )

    def test_not_binds_tighter_than_and(self) -> None:
        expr = parse("not a == 1 AND b == 2")

        self.assertEqual(
            expr, BinaryExpr("AND", UnaryExpr("NOT", equals("a", 1)), equals("b", 2))
        )

    def test_binary_operators_are_left_associative(self) -> None:
        for operator in ("AND", "OR"):
            with self.subTest(operator=operator):
                expr = parse(f"a == 1 {operator} b == 2 {operator} c == 3")

                self.assertEqual(
                    expr,
                    BinaryExpr(
                        operator,
                        BinaryExpr(operator, equals("a", 1), equals("b", 2)),
                        equals("c", 3),
                    ),
                )

    def test_nested_parentheses_override_precedence(self) -> None:
        expr = parse("NOT ((a == 1 OR (b == 2)) AND c == 3)")

        self.assertEqual(
            expr,
            UnaryExpr(
                "NOT",
                BinaryExpr(
                    "AND", BinaryExpr("OR", equals("a", 1), equals("b", 2)), equals("c", 3)
                ),
            ),
        )

    def test_chained_not_nests(self) -> None:
        expr = parse("NOT NOT a == 1")

        self.assertEqual(expr, UnaryExpr("NOT", UnaryExpr("NOT", equals("a", 1))))


class ParserErrorTests(unittest.TestCase):
    def assert_parse_errors(self, cases: list[tuple[str, int]]) -> None:
        for source, expected_position in cases:
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as caught:
                    parse(source)

                self.assertEqual(caught.exception.position, expected_position)

    def test_empty_input(self) -> None:
        self.assert_parse_errors([("", 0), ("  \n", 3)])

    def test_missing_operator_or_operand(self) -> None:
        self.assert_parse_errors(
            [
                ("x", 1),
                ("x ==", 4),
                ("x == AND y == 1", 5),
                ("x in", 4),
                ("x == 1 AND", 10),
                ("x == 1 OR OR y == 2", 10),
                ("AND x == 1", 0),
                ("NOT", 3),
                ("()", 1),
            ]
        )

    def test_invalid_field_reference(self) -> None:
        self.assert_parse_errors(
            [("1 == x", 0), (".x == 1", 0), ("x. == 1", 3), ("x.in == 1", 2)]
        )

    def test_wrong_right_side_kind(self) -> None:
        self.assert_parse_errors(
            [("x == [1]", 5), ("x contains [1]", 11), ("x == y", 5), ("x in 1", 5)]
        )

    def test_malformed_list(self) -> None:
        self.assert_parse_errors(
            [
                ("x in [1,]", 8),
                ("x in [,1]", 6),
                ("x in [1 2]", 8),
                ("x in [[1]]", 6),
                ("x in [y]", 6),
            ]
        )

    def test_unclosed_delimiter_points_at_end_of_input(self) -> None:
        self.assert_parse_errors(
            [("(x == 1", 7), ("((x == 1)", 9), ("x in [", 6), ("x in [1, 2", 10)]
        )

    def test_trailing_tokens(self) -> None:
        self.assert_parse_errors([("x == 1)", 6), ("x == 1 y == 2", 7), ("x == 1 == 2", 7)])

    def test_integer_beyond_python_digit_limit(self) -> None:
        source = "x == " + "9" * 5_000

        with self.assertRaises(ParseError) as caught:
            parse(source)

        self.assertEqual(caught.exception.position, 5)

    def test_lexer_errors_propagate(self) -> None:
        with self.assertRaises(LexError) as caught:
            parse("x == 1 AND y = 2")

        self.assertEqual(caught.exception.position, 13)


class EvaluatorTestCase(unittest.TestCase):
    """Shared assertions for tables of filters and records."""

    def assert_results(self, cases: list[tuple[str, Mapping[str, Any], bool]]) -> None:
        for source, record, expected_result in cases:
            with self.subTest(source=source, record=record):
                result = evaluate_source(source, record)

                self.assertIs(result, expected_result)

    def assert_eval_errors(self, cases: list[tuple[str, Mapping[str, Any]]]) -> None:
        for source, record in cases:
            with self.subTest(source=source, record=record):
                expr = parse(source)

                with self.assertRaises(EvalError):
                    evaluate(expr, record)


class FieldResolutionTests(EvaluatorTestCase):
    def test_nested_lookup_through_any_mapping(self) -> None:
        address = {"address": {"city": "Paris"}}
        dict_record = {"user": address}
        proxy_record = MappingProxyType({"user": MappingProxyType(address)})

        self.assert_results(
            [
                ("user.address.city == 'Paris'", dict_record, True),
                ("user.address.city == 'Paris'", proxy_record, True),
            ]
        )

    def test_path_is_missing_when_a_step_has_no_key_or_is_not_a_mapping(self) -> None:
        self.assert_results(
            [
                ("user.name != null", {}, True),
                ("user.name != null", {"user": {}}, True),
                ("user.name != null", {"user": None}, True),
                ("user.name != null", {"user": ["name"]}, True),
                ("user.name != null", {"user.name": None}, True),
            ]
        )

    def test_missing_field_only_satisfies_not_equal(self) -> None:
        self.assert_results(
            [
                ("x == null", {}, False),
                ("x == 1", {}, False),
                ("x != null", {}, True),
                ("x != 1", {}, True),
                ("x < 1", {}, False),
                ("x <= 1", {}, False),
                ("x > 1", {}, False),
                ("x >= null", {}, False),
                ("x in [null]", {}, False),
                ("x contains null", {}, False),
            ]
        )

    def test_present_none_equals_only_null(self) -> None:
        self.assert_results(
            [
                ("x == null", {"x": None}, True),
                ("x != null", {"x": None}, False),
                ("x == 0", {"x": None}, False),
                ("x == false", {"x": None}, False),
            ]
        )


class EqualityTests(EvaluatorTestCase):
    def test_bool_never_equals_number(self) -> None:
        self.assert_results(
            [
                ("x == 1", {"x": True}, False),
                ("x != 1", {"x": True}, True),
                ("x == 0", {"x": False}, False),
                ("x == 1.0", {"x": True}, False),
                ("x == true", {"x": 1}, False),
                ("x == false", {"x": 0.0}, False),
            ]
        )

    def test_bool_equals_same_bool(self) -> None:
        self.assert_results(
            [("x == true", {"x": True}, True), ("x == true", {"x": False}, False)]
        )

    def test_int_and_float_compare_numerically(self) -> None:
        self.assert_results(
            [
                ("x == 1.0", {"x": 1}, True),
                ("x == 1", {"x": 1.0}, True),
                ("x != 1", {"x": 1.5}, True),
            ]
        )

    def test_strings_equal_only_identical_strings(self) -> None:
        self.assert_results(
            [
                ("x == 'a'", {"x": "a"}, True),
                ("x == 'a'", {"x": "A"}, False),
                ("x == 1", {"x": "1"}, False),
            ]
        )


class OrderingTests(EvaluatorTestCase):
    def test_numbers(self) -> None:
        self.assert_results(
            [
                ("x < 2", {"x": 1}, True),
                ("x < 2", {"x": 2}, False),
                ("x <= 2", {"x": 2.0}, True),
                ("x <= 2", {"x": 2.5}, False),
                ("x > 1.5", {"x": 2}, True),
                ("x > 2", {"x": 2}, False),
                ("x >= -1", {"x": -1}, True),
                ("x >= -1", {"x": -2}, False),
            ]
        )

    def test_strings_order_lexicographically(self) -> None:
        self.assert_results(
            [
                ("x < 'b'", {"x": "a"}, True),
                ("x <= 'b'", {"x": "b"}, True),
                ("x > '9'", {"x": "10"}, False),
                ("x >= 'b'", {"x": "a"}, False),
            ]
        )

    def test_unorderable_operands_raise(self) -> None:
        self.assert_eval_errors(
            [
                ("x < 1", {"x": None}),
                ("x < null", {"x": None}),
                ("x <= 1", {"x": True}),
                ("x > true", {"x": 1}),
                ("x >= true", {"x": True}),
                ("x < 1", {"x": "1"}),
                ("x < '1'", {"x": 1}),
                ("x > 1", {"x": [1]}),
                ("x > 1", {"x": {"y": 1}}),
            ]
        )


class MembershipTests(EvaluatorTestCase):
    def test_in_uses_strict_equality(self) -> None:
        self.assert_results(
            [
                ("x in ['a', 'b']", {"x": "b"}, True),
                ("x in ['a', 'b']", {"x": "c"}, False),
                ("x in []", {"x": 1}, False),
                ("x in [1, 0]", {"x": True}, False),
                ("x in [1, true]", {"x": True}, True),
                ("x in [1.0]", {"x": 1}, True),
                ("x in [null]", {"x": None}, True),
            ]
        )


class ContainmentTests(EvaluatorTestCase):
    def test_string_field_searches_for_substring(self) -> None:
        self.assert_results(
            [
                ("x contains 'ell'", {"x": "hello"}, True),
                ("x contains ''", {"x": "hello"}, True),
                ("x contains 'ELL'", {"x": "hello"}, False),
            ]
        )

    def test_sequence_field_uses_strict_equality(self) -> None:
        self.assert_results(
            [
                ("x contains 'a'", {"x": ["a", "b"]}, True),
                ("x contains 'a'", {"x": ("a", "b")}, True),
                ("x contains 'a'", {"x": ["abc"]}, False),
                ("x contains 1", {"x": [True]}, False),
                ("x contains false", {"x": (0, 0.0)}, False),
                ("x contains 1.0", {"x": [1]}, True),
                ("x contains null", {"x": [None]}, True),
                ("x contains 1", {"x": []}, False),
            ]
        )

    def test_unsupported_operands_raise(self) -> None:
        self.assert_eval_errors(
            [
                ("x contains 1", {"x": "1"}),
                ("x contains null", {"x": "null"}),
                ("x contains 1", {"x": 1}),
                ("x contains true", {"x": True}),
                ("x contains null", {"x": None}),
                ("x contains 'a'", {"x": {"a": 1}}),
            ]
        )


class BooleanLogicTests(EvaluatorTestCase):
    def test_truth_tables(self) -> None:
        record = {"t": True, "f": False}

        self.assert_results(
            [
                ("NOT t == true", record, False),
                ("NOT f == true", record, True),
                ("t == true AND t == true", record, True),
                ("t == true AND f == true", record, False),
                ("f == true AND t == true", record, False),
                ("f == true OR t == true", record, True),
                ("t == true OR f == true", record, True),
                ("f == true OR f == true", record, False),
            ]
        )

    def test_decided_left_side_skips_failing_right_side(self) -> None:
        record = {"x": 1, "text": "abc"}

        self.assert_results(
            [
                ("x == 2 AND text < 1", record, False),
                ("x == 1 OR text < 1", record, True),
                ("x == 2 AND (text < 1 OR text < 1) OR x == 1", record, True),
                ("NOT (x == 1 OR text < 1)", record, False),
            ]
        )

    def test_undecided_left_side_evaluates_failing_right_side(self) -> None:
        record = {"x": 1, "text": "abc"}

        self.assert_eval_errors(
            [("x == 1 AND text < 1", record), ("x == 2 OR text < 1", record)]
        )

    def test_failing_left_side_raises(self) -> None:
        record = {"x": 1, "text": "abc"}

        self.assert_eval_errors(
            [("text < 1 AND x == 2", record), ("text < 1 OR x == 1", record)]
        )


class DeepExpressionTests(unittest.TestCase):
    """Deep ASTs are only evaluated: comparing or printing them would recurse."""

    def test_deep_parentheses(self) -> None:
        source = "(" * DEEP_NESTING + "x == 1" + ")" * DEEP_NESTING

        result = evaluate_source(source, {"x": 1})

        self.assertIs(result, True)

    def test_long_not_chain(self) -> None:
        even_chain = "NOT " * DEEP_NESTING + "x == 1"
        odd_chain = "NOT " + even_chain

        even_result = evaluate_source(even_chain, {"x": 1})
        odd_result = evaluate_source(odd_chain, {"x": 1})

        self.assertIs(even_result, True)
        self.assertIs(odd_result, False)

    def test_long_and_chain(self) -> None:
        expr = parse(" AND ".join(["x == 1"] * (DEEP_NESTING - 1) + ["y == 2"]))

        matching_result = evaluate(expr, {"x": 1, "y": 2})
        last_term_fails_result = evaluate(expr, {"x": 1, "y": 3})

        self.assertIs(matching_result, True)
        self.assertIs(last_term_fails_result, False)


class CompiledFilterTests(unittest.TestCase):
    def test_compile_keeps_source_and_ast(self) -> None:
        source = "age >= 18"

        compiled = compile_filter(source)

        self.assertEqual(compiled, CompiledFilter(source=source, ast=parse(source)))

    def test_compile_rejects_invalid_source(self) -> None:
        with self.assertRaises(LexError):
            compile_filter("x = 1")
        with self.assertRaises(ParseError):
            compile_filter("x ==")

    def test_compiled_filter_is_immutable(self) -> None:
        compiled = compile_filter("x == 1")

        with self.assertRaises(FrozenInstanceError):
            setattr(compiled, "source", "x == 2")

    def test_matches_can_be_reused_across_records(self) -> None:
        compiled = compile_filter("age >= 18 AND NOT banned == true")

        adult_result = compiled.matches({"age": 30, "banned": False})
        minor_result = compiled.matches({"age": 10})
        banned_result = compiled.matches({"age": 30, "banned": True})

        self.assertIs(adult_result, True)
        self.assertIs(minor_result, False)
        self.assertIs(banned_result, False)

    def test_filter_records_returns_original_records_in_order(self) -> None:
        compiled = compile_filter("tags contains 'x'")
        first_match = {"id": 1, "tags": ["x"]}
        non_match = {"id": 2, "tags": []}
        second_match = {"id": 3, "tags": ["y", "x"]}
        records = (record for record in (first_match, non_match, second_match))

        matching_records = compiled.filter_records(records)

        self.assertIsInstance(matching_records, list)
        self.assertEqual(len(matching_records), 2)
        self.assertIs(matching_records[0], first_match)
        self.assertIs(matching_records[1], second_match)

    def test_filter_records_of_nothing_is_empty(self) -> None:
        matching_records = compile_filter("x == 1").filter_records([])

        self.assertEqual(matching_records, [])

    def test_filter_records_propagates_evaluation_errors(self) -> None:
        compiled = compile_filter("x < 5")

        with self.assertRaises(EvalError):
            compiled.filter_records([{"x": 1}, {"x": "text"}])


if __name__ == "__main__":
    unittest.main()
