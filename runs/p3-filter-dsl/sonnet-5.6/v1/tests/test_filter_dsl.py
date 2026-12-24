"""Behavior tests for the filter DSL public API."""

from __future__ import annotations

import dataclasses
import unittest
from collections.abc import Mapping
from types import MappingProxyType
from typing import Any

import filter_dsl
from filter_dsl import (
    BinaryExpr,
    CompiledFilter,
    ComparisonExpr,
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

DEEP = 100_000


def run_filter(source: str, record: Mapping[str, Any]) -> bool:
    return evaluate(parse(source), record)


def make_comparison(name: str, value: int = 1) -> ComparisonExpr:
    return ComparisonExpr(FieldRef((name,)), "==", Literal(value))


class PublicApiTests(unittest.TestCase):
    def test_all_lists_every_public_symbol(self) -> None:
        expected = {
            "FilterError", "LexError", "ParseError", "EvalError", "TokenType", "Token",
            "tokenize", "FieldRef", "Literal", "ListLiteral", "ComparisonExpr", "UnaryExpr",
            "BinaryExpr", "Expr", "parse", "evaluate", "CompiledFilter", "compile_filter",
        }

        self.assertEqual(set(filter_dsl.__all__), expected)

    def test_library_errors_share_base_class(self) -> None:
        for error_type in (LexError, ParseError, EvalError):
            with self.subTest(error_type=error_type.__name__):
                self.assertTrue(issubclass(error_type, FilterError))


class LexerTokenTests(unittest.TestCase):
    def test_operators_and_punctuation(self) -> None:
        tokens = tokenize("( ) [ ] , . == != < <= > >=")

        expected_types = [
            TokenType.LPAREN, TokenType.RPAREN, TokenType.LBRACKET, TokenType.RBRACKET,
            TokenType.COMMA, TokenType.DOT, TokenType.EQ, TokenType.NEQ, TokenType.LT,
            TokenType.LTE, TokenType.GT, TokenType.GTE, TokenType.EOF,
        ]
        self.assertEqual([token.type for token in tokens], expected_types)

    def test_keywords_are_case_insensitive(self) -> None:
        tokens = tokenize("aNd Or NOT in Contains TRUE False NuLL")

        expected_types = [
            TokenType.AND, TokenType.OR, TokenType.NOT, TokenType.IN, TokenType.CONTAINS,
            TokenType.BOOL, TokenType.BOOL, TokenType.NULL, TokenType.EOF,
        ]
        self.assertEqual([token.type for token in tokens], expected_types)
        self.assertEqual([token.value for token in tokens[5:8]], ["true", "false", "null"])

    def test_identifiers_positions_and_whitespace(self) -> None:
        tokens = tokenize(" \t_a1\r\nandy ")

        expected = [
            Token(TokenType.IDENT, "_a1", 2),
            Token(TokenType.IDENT, "andy", 7),
            Token(TokenType.EOF, "", 12),
        ]
        self.assertEqual(tokens, expected)

    def test_quoted_strings_unescape_content(self) -> None:
        cases = [
            ('"plain"', "plain"),
            ("'plain'", "plain"),
            (r'"\\ \" \' \n \t"', "\\ \" ' \n \t"),
        ]
        for source, expected in cases:
            with self.subTest(source=source):
                token = tokenize(source)[0]

                self.assertEqual(token, Token(TokenType.STRING, expected, 0))

    def test_numbers(self) -> None:
        for source in ("0", "42", "-7", "3.14", "-0.5"):
            with self.subTest(source=source):
                token = tokenize(source)[0]

                self.assertEqual(token, Token(TokenType.NUMBER, source, 0))


class LexerErrorTests(unittest.TestCase):
    def assert_lex_error(self, source: str, *positions: int) -> None:
        with self.assertRaises(LexError) as caught:
            tokenize(source)

        self.assertIn(caught.exception.position, positions)

    def test_lone_operator_characters(self) -> None:
        for source in ("a = 1", "a ! 1", "a - b"):
            with self.subTest(source=source):
                self.assert_lex_error(source, 2)

    def test_unexpected_character(self) -> None:
        self.assert_lex_error("a == @", 5)

    def test_non_ascii_letters_and_digits_are_rejected(self) -> None:
        # Latin small e with acute, and Arabic-Indic digit three.
        for code_point in (0xE9, 0x663):
            with self.subTest(code_point=code_point):
                self.assert_lex_error("a == " + chr(code_point), 5)

    def test_unterminated_string_reports_opening_quote(self) -> None:
        self.assert_lex_error('a == "abc', 5)

    def test_invalid_escape(self) -> None:
        # The spec allows either the backslash or the escaped character.
        self.assert_lex_error(r'"ab\q"', 3, 4)

    def test_trailing_dot(self) -> None:
        # The spec allows either the number start or the dot.
        self.assert_lex_error("a == 3.", 5, 6)


class ParserStructureTests(unittest.TestCase):
    def test_not_binds_tighter_than_and_which_binds_tighter_than_or(self) -> None:
        tree = parse("a == 1 or not b == 1 and c == 1")

        negation = UnaryExpr("NOT", make_comparison("b"))
        conjunction = BinaryExpr("AND", negation, make_comparison("c"))
        self.assertEqual(tree, BinaryExpr("OR", make_comparison("a"), conjunction))

    def test_and_or_are_left_associative(self) -> None:
        for operator in ("AND", "OR"):
            with self.subTest(operator=operator):
                tree = parse(f"a == 1 {operator} b == 1 {operator} c == 1")

                left = BinaryExpr(operator, make_comparison("a"), make_comparison("b"))
                self.assertEqual(tree, BinaryExpr(operator, left, make_comparison("c")))

    def test_parentheses_override_precedence(self) -> None:
        tree = parse("((a == 1 OR b == 1)) AND c == 1")

        group = BinaryExpr("OR", make_comparison("a"), make_comparison("b"))
        self.assertEqual(tree, BinaryExpr("AND", group, make_comparison("c")))

    def test_chained_not(self) -> None:
        tree = parse("NOT not a == 1")

        self.assertEqual(tree, UnaryExpr("NOT", UnaryExpr("NOT", make_comparison("a"))))

    def test_dotted_field_path(self) -> None:
        tree = parse("user.address.city == 'x'")

        self.assertEqual(tree.field, FieldRef(("user", "address", "city")))

    def test_comparison_operators_are_normalized(self) -> None:
        for operator in ("==", "!=", "<", "<=", ">", ">=", "CONTAINS"):
            with self.subTest(operator=operator):
                tree = parse(f"a {operator} 1")

                self.assertEqual(tree.operator, operator.lower())

    def test_literal_values_keep_their_types(self) -> None:
        cases: list[tuple[str, str | int | float | bool | None]] = [
            ("'s'", "s"), ("-7", -7), ("2.0", 2.0), ("TRUE", True), ("false", False), ("null", None),
        ]
        for source, expected in cases:
            with self.subTest(source=source):
                literal = parse(f"a == {source}").value

                self.assertEqual(literal.value, expected)
                self.assertIs(type(literal.value), type(expected))

    def test_in_lists(self) -> None:
        cases = [
            ("a IN []", ()),
            ("a in [1, 'b', null]", (Literal(1), Literal("b"), Literal(None))),
        ]
        for source, items in cases:
            with self.subTest(source=source):
                tree = parse(source)

                self.assertEqual(tree, ComparisonExpr(FieldRef(("a",)), "in", ListLiteral(items)))

    def test_nodes_are_immutable(self) -> None:
        tree = parse("a == 1")

        with self.assertRaises(dataclasses.FrozenInstanceError):
            tree.operator = "!="


class ParserErrorTests(unittest.TestCase):
    def assert_parse_errors(self, cases: list[tuple[str, int]]) -> None:
        for source, position in cases:
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as caught:
                    parse(source)

                self.assertEqual(caught.exception.position, position)

    def test_empty_input(self) -> None:
        self.assert_parse_errors([("", 0), ("   ", 3)])

    def test_incomplete_comparison(self) -> None:
        self.assert_parse_errors([("x", 1), ("x ==", 4), ("x. == 1", 3), ("== 1", 0)])

    def test_wrong_rhs_kind(self) -> None:
        self.assert_parse_errors([("x == [1]", 5), ("x in 1", 5), ("x == y", 5), ("x contains [1]", 11)])

    def test_malformed_list(self) -> None:
        self.assert_parse_errors([("x in [1,]", 8), ("x in [1 2]", 8), ("x in [[1]]", 6)])

    def test_unclosed_delimiters(self) -> None:
        self.assert_parse_errors([("(x == 1", 7), ("x in [1", 7)])

    def test_trailing_tokens(self) -> None:
        self.assert_parse_errors([("x == 1 y", 7), ("x == 1)", 6)])


class FieldResolutionTests(unittest.TestCase):
    def test_nested_lookup_accepts_any_mapping(self) -> None:
        record = MappingProxyType({"a": MappingProxyType({"b": 2})})

        self.assertTrue(run_filter("a.b == 2", record))

    def test_missing_field_is_distinct_from_null(self) -> None:
        for record in ({}, {"a": {}}, {"a": 5}, {"a": None}):
            with self.subTest(record=record):
                self.assertFalse(run_filter("a.b == null", record))
                self.assertTrue(run_filter("a.b != null", record))

    def test_present_null_equals_null(self) -> None:
        self.assertTrue(run_filter("a == null", {"a": None}))
        self.assertFalse(run_filter("a != null", {"a": None}))

    def test_missing_field_is_false_for_other_operators(self) -> None:
        for source in ("a < 1", "a <= 1", "a > 1", "a >= 1", "a in [null]", "a contains 'x'"):
            with self.subTest(source=source):
                self.assertFalse(run_filter(source, {}))


class EqualityTests(unittest.TestCase):
    def test_bool_is_never_equal_to_number(self) -> None:
        cases = [(True, "1"), (True, "1.0"), (False, "0"), (1, "true"), (0, "false")]
        for field_value, literal in cases:
            with self.subTest(field_value=field_value, literal=literal):
                self.assertFalse(run_filter(f"a == {literal}", {"a": field_value}))
                self.assertTrue(run_filter(f"a != {literal}", {"a": field_value}))

    def test_int_equals_float(self) -> None:
        self.assertTrue(run_filter("a == 1.0", {"a": 1}))
        self.assertTrue(run_filter("a == 1", {"a": 1.0}))

    def test_bool_equals_same_bool(self) -> None:
        self.assertTrue(run_filter("a == true", {"a": True}))


class OrderingTests(unittest.TestCase):
    def test_numeric_and_string_ordering(self) -> None:
        cases: list[tuple[str, int | float | str, bool]] = [
            ("a < 2", 1.5, True),
            ("a <= 2", 2, True),
            ("a > 2", 2, False),
            ("a >= 2.5", 3, True),
            ("a < 'b'", "a", True),
            ("a > 'b'", "a", False),
        ]
        for source, field_value, expected in cases:
            with self.subTest(source=source, field_value=field_value):
                self.assertIs(run_filter(source, {"a": field_value}), expected)

    def test_invalid_operand_types_raise(self) -> None:
        cases: list[tuple[object, str]] = [
            (None, "1"), (True, "0"), (1, "true"), ("1", "1"), (1, "'1'"),
            ([1], "1"), ({}, "1"), (1, "null"),
        ]
        for field_value, literal in cases:
            with self.subTest(field_value=field_value, literal=literal):
                with self.assertRaises(EvalError):
                    run_filter(f"a > {literal}", {"a": field_value})


class MembershipTests(unittest.TestCase):
    def test_in_uses_strict_equality(self) -> None:
        cases: list[tuple[object, str, bool]] = [
            (1.0, "[1]", True),
            (None, "[null]", True),
            (True, "[1]", False),
            (0, "[false]", False),
            ("x", "[]", False),
        ]
        for field_value, items, expected in cases:
            with self.subTest(field_value=field_value, items=items):
                self.assertIs(run_filter(f"a in {items}", {"a": field_value}), expected)


class ContainmentTests(unittest.TestCase):
    def test_substring(self) -> None:
        self.assertTrue(run_filter("a contains 'ell'", {"a": "hello"}))
        self.assertFalse(run_filter("a contains 'z'", {"a": "hello"}))

    def test_sequences_use_strict_equality(self) -> None:
        cases: list[tuple[object, str, bool]] = [
            ([1, 2], "2.0", True),
            (("a", None), "null", True),
            ([True], "1", False),
            ((0,), "false", False),
        ]
        for field_value, literal, expected in cases:
            with self.subTest(field_value=field_value, literal=literal):
                self.assertIs(run_filter(f"a contains {literal}", {"a": field_value}), expected)

    def test_invalid_types_raise(self) -> None:
        cases: list[tuple[object, str]] = [
            ("abc", "1"), (1, "1"), (True, "true"), (None, "null"), ({"k": 1}, "'k'"),
        ]
        for field_value, literal in cases:
            with self.subTest(field_value=field_value, literal=literal):
                with self.assertRaises(EvalError):
                    run_filter(f"a contains {literal}", {"a": field_value})


class BooleanOperatorTests(unittest.TestCase):
    def test_truth_tables(self) -> None:
        for left in (False, True):
            for right in (False, True):
                with self.subTest(left=left, right=right):
                    record = {"l": left, "r": right}

                    self.assertIs(run_filter("l == true AND r == true", record), left and right)
                    self.assertIs(run_filter("l == true OR r == true", record), left or right)
                    self.assertIs(run_filter("NOT l == true", record), not left)

    def test_short_circuit_skips_failing_right_side(self) -> None:
        record = {"a": 1, "bad": None}

        self.assertFalse(run_filter("a == 2 AND bad > 1", record))
        self.assertTrue(run_filter("a == 1 OR bad > 1", record))

    def test_right_side_errors_when_evaluated(self) -> None:
        for source in ("a == 1 AND bad > 1", "a == 2 OR bad > 1"):
            with self.subTest(source=source):
                with self.assertRaises(EvalError):
                    run_filter(source, {"a": 1, "bad": None})


class CompiledFilterTests(unittest.TestCase):
    def test_compile_exposes_source_and_ast(self) -> None:
        compiled = compile_filter("a == 1")

        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, "a == 1")
        self.assertEqual(compiled.ast, make_comparison("a"))

    def test_matches_single_record(self) -> None:
        compiled = compile_filter("a == 1")

        self.assertTrue(compiled.matches({"a": 1}))
        self.assertFalse(compiled.matches({"a": 2}))

    def test_filter_records_keeps_order_from_any_iterable(self) -> None:
        records = [{"a": 3}, {"a": 1}, {"a": 2}]
        compiled = compile_filter("a >= 2")

        matched = compiled.filter_records(record for record in records)

        self.assertEqual(matched, [records[0], records[2]])

    def test_compile_rejects_invalid_source(self) -> None:
        with self.assertRaises(ParseError):
            compile_filter("a ==")


class DeepInputTests(unittest.TestCase):
    def test_nested_parentheses(self) -> None:
        source = "(" * DEEP + "a == 1" + ")" * DEEP

        self.assertTrue(run_filter(source, {"a": 1}))

    def test_unclosed_nested_parentheses(self) -> None:
        source = "(" * DEEP + "a == 1"

        with self.assertRaises(ParseError) as caught:
            parse(source)

        self.assertEqual(caught.exception.position, len(source))

    def test_not_chain(self) -> None:
        source = "NOT " * (DEEP + 1) + "a == 1"

        self.assertFalse(run_filter(source, {"a": 1}))

    def test_long_and_or_chains(self) -> None:
        # Every term must be evaluated: only the last one decides the result.
        for operator, leading, last, expected in (("AND", 1, 2, False), ("OR", 2, 1, True)):
            with self.subTest(operator=operator):
                terms = [f"a == {leading}"] * DEEP + [f"a == {last}"]

                compiled = compile_filter(f" {operator} ".join(terms))

                self.assertIs(compiled.matches({"a": 1}), expected)

    def test_right_nested_groups(self) -> None:
        source = "a == 1 AND (" * DEEP + "a == 1" + ")" * DEEP

        self.assertTrue(run_filter(source, {"a": 1}))

    def test_long_field_path(self) -> None:
        record: dict[str, Any] = {"a": 1}
        for _ in range(DEEP - 1):
            record = {"a": record}
        path = ".".join(["a"] * DEEP)

        self.assertTrue(run_filter(f"{path} == 1", record))

    def test_long_list_and_string(self) -> None:
        items = ", ".join(["0"] * DEEP + ["1"])
        text = "x" * DEEP

        self.assertTrue(run_filter(f"a in [{items}]", {"a": 1}))
        self.assertTrue(run_filter(f"a == '{text}'", {"a": text}))


if __name__ == "__main__":
    unittest.main()
