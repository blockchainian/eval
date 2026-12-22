"""Tests for the filter DSL, exercised through its public API."""

import unittest
from dataclasses import FrozenInstanceError
from typing import Any

from filter_dsl import (
    BinaryExpr,
    ComparisonExpr,
    EvalError,
    Expr,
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


def equals_one(field_name: str) -> ComparisonExpr:
    """Build the AST of `<field_name> == 1`."""
    return ComparisonExpr(FieldRef((field_name,)), "==", Literal(1))


class ErrorTests(unittest.TestCase):
    def test_all_errors_derive_from_filter_error(self) -> None:
        for error_type in (LexError, ParseError, EvalError):
            with self.subTest(error_type=error_type.__name__):
                self.assertTrue(issubclass(error_type, FilterError))

    def test_positioned_errors_expose_message_and_position(self) -> None:
        for error_type in (LexError, ParseError):
            with self.subTest(error_type=error_type.__name__):
                error = error_type("broken", 7)

                self.assertEqual(error.message, "broken")
                self.assertEqual(error.position, 7)
                self.assertEqual(str(error), "broken at position 7")

    def test_eval_error_exposes_message(self) -> None:
        self.assertEqual(EvalError("broken").message, "broken")


class LexerTests(unittest.TestCase):
    def assert_single_token(
        self, source: str, token_type: TokenType, token_value: str
    ) -> None:
        self.assertEqual(
            tokenize(source),
            [
                Token(token_type, token_value, 0),
                Token(TokenType.EOF, "", len(source)),
            ],
        )

    def assert_lex_error(self, source: str, position: int) -> None:
        with self.assertRaises(LexError) as caught:
            tokenize(source)
        self.assertEqual(caught.exception.position, position)


class LexerLayoutTests(LexerTests):
    def test_empty_source_yields_only_eof(self) -> None:
        self.assertEqual(tokenize(""), [Token(TokenType.EOF, "", 0)])

    def test_whitespace_is_skipped(self) -> None:
        self.assertEqual(
            tokenize(" \t\r\nx "),
            [Token(TokenType.IDENT, "x", 4), Token(TokenType.EOF, "", 6)],
        )

    def test_positions_are_source_offsets(self) -> None:
        tokens = tokenize("a.b >= 'x'")

        self.assertEqual(
            tokens,
            [
                Token(TokenType.IDENT, "a", 0),
                Token(TokenType.DOT, ".", 1),
                Token(TokenType.IDENT, "b", 2),
                Token(TokenType.GTE, ">=", 4),
                Token(TokenType.STRING, "x", 7),
                Token(TokenType.EOF, "", 10),
            ],
        )


class LexerSymbolTests(LexerTests):
    def test_symbols(self) -> None:
        symbols = {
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
        for symbol, token_type in symbols.items():
            with self.subTest(symbol=symbol):
                self.assert_single_token(symbol, token_type, symbol)

    def test_invalid_characters_report_their_position(self) -> None:
        for source in ("x = 1", "x ! 1", "x @ 1", "x é 1", "x \\ 1", "x \f 1"):
            with self.subTest(source=source):
                self.assert_lex_error(source, 2)


class LexerWordTests(LexerTests):
    def test_identifiers(self) -> None:
        for identifier in ("x", "_", "_private", "Name2", "android", "nullable"):
            with self.subTest(identifier=identifier):
                self.assert_single_token(identifier, TokenType.IDENT, identifier)

    def test_operator_keywords_ignore_case(self) -> None:
        keywords = {
            TokenType.AND: ("AND", "and", "aNd"),
            TokenType.OR: ("OR", "or", "Or"),
            TokenType.NOT: ("NOT", "not", "nOt"),
            TokenType.IN: ("IN", "in", "In"),
            TokenType.CONTAINS: ("CONTAINS", "contains", "Contains"),
        }
        for token_type, spellings in keywords.items():
            for spelling in spellings:
                with self.subTest(spelling=spelling):
                    self.assertIs(tokenize(spelling)[0].type, token_type)

    def test_literal_keywords_are_normalized_to_lowercase(self) -> None:
        literals = {
            "true": TokenType.BOOL,
            "TRUE": TokenType.BOOL,
            "False": TokenType.BOOL,
            "null": TokenType.NULL,
            "NULL": TokenType.NULL,
        }
        for spelling, token_type in literals.items():
            with self.subTest(spelling=spelling):
                self.assert_single_token(spelling, token_type, spelling.lower())


class LexerStringTests(LexerTests):
    def test_string_contents(self) -> None:
        strings = {
            '""': "",
            "''": "",
            '"abc"': "abc",
            "'abc'": "abc",
            "\"it's\"": "it's",
            "'say \"hi\"'": 'say "hi"',
            "'AND é'": "AND é",
        }
        for source, content in strings.items():
            with self.subTest(source=source):
                self.assert_single_token(source, TokenType.STRING, content)

    def test_escapes_work_in_both_quote_styles(self) -> None:
        escapes = {
            r"\\": "\\",
            r"\"": '"',
            r"\'": "'",
            r"\n": "\n",
            r"\t": "\t",
            r"\\n": "\\n",
        }
        for escape, content in escapes.items():
            for quote in ('"', "'"):
                with self.subTest(escape=escape, quote=quote):
                    source = f"{quote}{escape}{quote}"
                    self.assert_single_token(source, TokenType.STRING, content)

    def test_unterminated_string_reports_opening_quote(self) -> None:
        for source in ('x == "abc', "x == 'abc", "x == 'abc\"", "x == 'a\\'", "x == '\\"):
            with self.subTest(source=source):
                self.assert_lex_error(source, 5)

    def test_invalid_escape_reports_backslash(self) -> None:
        self.assert_lex_error(r"x == 'ab\q'", 8)


class LexerNumberTests(LexerTests):
    def test_numbers(self) -> None:
        for number in ("0", "42", "-7", "3.14", "-0.5", "007"):
            with self.subTest(number=number):
                self.assert_single_token(number, TokenType.NUMBER, number)

    def test_malformed_numbers_report_number_start(self) -> None:
        for source in ("x == -", "x == -a", "x == - 1", "x == -.5", "x == 3.", "x == -3.a"):
            with self.subTest(source=source):
                self.assert_lex_error(source, 5)


class ParserTests(unittest.TestCase):
    def assert_parse_error(self, source: str, position: int) -> None:
        with self.assertRaises(ParseError) as caught:
            parse(source)
        self.assertEqual(caught.exception.position, position)


class ParserBooleanTests(ParserTests):
    def test_and_binds_tighter_than_or(self) -> None:
        self.assertEqual(
            parse("a == 1 OR b == 1 AND c == 1"),
            BinaryExpr(
                "OR",
                equals_one("a"),
                BinaryExpr("AND", equals_one("b"), equals_one("c")),
            ),
        )

    def test_not_binds_tighter_than_and(self) -> None:
        self.assertEqual(
            parse("not a == 1 and b == 1"),
            BinaryExpr("AND", UnaryExpr("NOT", equals_one("a")), equals_one("b")),
        )

    def test_and_and_or_are_left_associative(self) -> None:
        for operator in ("AND", "OR"):
            with self.subTest(operator=operator):
                self.assertEqual(
                    parse(f"a == 1 {operator} b == 1 {operator} c == 1"),
                    BinaryExpr(
                        operator,
                        BinaryExpr(operator, equals_one("a"), equals_one("b")),
                        equals_one("c"),
                    ),
                )

    def test_parentheses_override_precedence(self) -> None:
        self.assertEqual(
            parse("((a == 1 OR (b == 1))) AND c == 1"),
            BinaryExpr(
                "AND",
                BinaryExpr("OR", equals_one("a"), equals_one("b")),
                equals_one("c"),
            ),
        )

    def test_not_can_be_chained(self) -> None:
        self.assertEqual(
            parse("NOT NOT a == 1"),
            UnaryExpr("NOT", UnaryExpr("NOT", equals_one("a"))),
        )


class ParserComparisonTests(ParserTests):
    def test_literal_operators(self) -> None:
        for operator in ("==", "!=", "<", "<=", ">", ">=", "contains"):
            with self.subTest(operator=operator):
                self.assertEqual(
                    parse(f"x {operator} 1"),
                    ComparisonExpr(FieldRef(("x",)), operator, Literal(1)),
                )

    def test_word_operators_are_normalized_to_lowercase(self) -> None:
        field = FieldRef(("x",))

        self.assertEqual(
            parse("x CONTAINS 'a'"), ComparisonExpr(field, "contains", Literal("a"))
        )
        self.assertEqual(parse("x IN []"), ComparisonExpr(field, "in", ListLiteral(())))

    def test_dotted_field_path(self) -> None:
        self.assertEqual(
            parse("user.address.city == 'Oslo'"),
            ComparisonExpr(
                FieldRef(("user", "address", "city")), "==", Literal("Oslo")
            ),
        )

    def test_literals_have_exact_python_types(self) -> None:
        literals: dict[str, Any] = {
            "'text'": "text",
            "42": 42,
            "-7": -7,
            "3.0": 3.0,
            "-0.5": -0.5,
            "true": True,
            "FALSE": False,
            "null": None,
        }
        for source, python_value in literals.items():
            with self.subTest(source=source):
                expression = parse(f"x == {source}")

                assert isinstance(expression, ComparisonExpr)
                assert isinstance(expression.value, Literal)
                self.assertEqual(expression.value.value, python_value)
                self.assertIs(type(expression.value.value), type(python_value))

    def test_list_literal(self) -> None:
        self.assertEqual(
            parse("x in ['a', 2, null]"),
            ComparisonExpr(
                FieldRef(("x",)),
                "in",
                ListLiteral((Literal("a"), Literal(2), Literal(None))),
            ),
        )

    def test_nodes_are_immutable(self) -> None:
        expression = parse("x == 1")

        with self.assertRaises(FrozenInstanceError):
            setattr(expression, "operator", "!=")


class ParserErrorTests(ParserTests):
    def test_syntax_errors_report_offending_token(self) -> None:
        error_positions = {
            # Missing pieces
            "": 0,
            "   ": 3,
            "x": 1,
            "x ==": 4,
            "x in": 4,
            "== 1": 0,
            "x == 1 AND": 10,
            "NOT": 3,
            "()": 1,
            # Field paths
            "x. == 1": 3,
            "x.in == 1": 2,
            ".x == 1": 0,
            # Wrong right-hand side
            "x == [1]": 5,
            "x contains ['a']": 11,
            "x == y": 5,
            "x in 1": 5,
            "x in (1)": 5,
            # Lists
            "x in [1,]": 8,
            "x in [,1]": 6,
            "x in [1 2]": 8,
            "x in [[1]]": 6,
            "x in [1": 7,
            "x in [": 6,
            # Parentheses and trailing tokens
            "(x == 1": 7,
            "x == 1)": 6,
            "x == 1 y == 2": 7,
            "x == 1 == 2": 7,
        }
        for source, position in error_positions.items():
            with self.subTest(source=source):
                self.assert_parse_error(source, position)

    def test_lex_errors_propagate(self) -> None:
        with self.assertRaises(LexError):
            parse("x = 1")


class EvaluatorTests(unittest.TestCase):
    def assert_matches(
        self, source: str, record: dict[str, Any], expected: bool
    ) -> None:
        self.assertIs(evaluate(parse(source), record), expected)

    def assert_eval_error(self, source: str, record: dict[str, Any]) -> None:
        with self.assertRaises(EvalError):
            evaluate(parse(source), record)


class FieldResolutionTests(EvaluatorTests):
    def test_nested_field(self) -> None:
        record = {"user": {"address": {"city": "Oslo"}}}

        self.assert_matches("user.address.city == 'Oslo'", record, True)
        self.assert_matches("user.address.city == 'Rome'", record, False)

    def test_missing_field_only_satisfies_not_equal(self) -> None:
        expected_results = {
            "{field} == null": False,
            "{field} == 1": False,
            "{field} != null": True,
            "{field} != 1": True,
            "{field} < 1": False,
            "{field} <= null": False,
            "{field} > 'a'": False,
            "{field} >= true": False,
            "{field} in [null]": False,
            "{field} contains 1": False,
        }
        record = {"user": {"name": "Ada"}}
        for field in ("absent", "user.absent", "user.name.first"):
            for template, expected in expected_results.items():
                source = template.format(field=field)
                with self.subTest(source=source):
                    self.assert_matches(source, record, expected)

    def test_none_is_present_and_equal_to_null(self) -> None:
        record = {"x": None}

        self.assert_matches("x == null", record, True)
        self.assert_matches("x != null", record, False)
        self.assert_matches("x == 0", record, False)
        self.assert_matches("x in [null]", record, True)


class EqualityTests(EvaluatorTests):
    def test_strict_equality(self) -> None:
        cases: list[tuple[Any, str, bool]] = [
            (True, "true", True),
            (False, "false", True),
            (True, "false", False),
            (True, "1", False),
            (True, "1.0", False),
            (False, "0", False),
            (1, "true", False),
            (0.0, "false", False),
            (1, "1.0", True),
            (1.0, "1", True),
            (1, "'1'", False),
            ("a", "'a'", True),
            ("a", "'A'", False),
            ([1], "1", False),
        ]
        for field_value, literal, are_equal in cases:
            with self.subTest(field_value=field_value, literal=literal):
                record = {"x": field_value}

                self.assert_matches(f"x == {literal}", record, are_equal)
                self.assert_matches(f"x != {literal}", record, not are_equal)
                self.assert_matches(f"x in [{literal}]", record, are_equal)


class OrderingTests(EvaluatorTests):
    def test_numbers_and_strings_are_ordered(self) -> None:
        cases: list[tuple[Any, str, tuple[bool, bool, bool, bool]]] = [
            # Expected results are for <, <=, >, >=
            (1, "2", (True, True, False, False)),
            (2, "2.0", (False, True, False, True)),
            (2.5, "2", (False, False, True, True)),
            ("a", "'b'", (True, True, False, False)),
            ("b", "'b'", (False, True, False, True)),
            ("c", "'b'", (False, False, True, True)),
        ]
        for field_value, literal, expected_results in cases:
            for operator, expected in zip(("<", "<=", ">", ">="), expected_results):
                with self.subTest(x=field_value, operator=operator, literal=literal):
                    source = f"x {operator} {literal}"
                    self.assert_matches(source, {"x": field_value}, expected)

    def test_other_types_raise(self) -> None:
        cases: list[tuple[Any, str]] = [
            (None, "1"),
            (None, "null"),
            (1, "null"),
            (True, "1"),
            (1, "true"),
            (True, "false"),
            ("1", "1"),
            (1, "'1'"),
            ([1], "1"),
            ({"a": 1}, "1"),
        ]
        for field_value, literal in cases:
            for operator in ("<", "<=", ">", ">="):
                with self.subTest(x=field_value, operator=operator, literal=literal):
                    self.assert_eval_error(f"x {operator} {literal}", {"x": field_value})


class MembershipTests(EvaluatorTests):
    def test_any_item_can_match(self) -> None:
        self.assert_matches("x in ['a', 'b']", {"x": "b"}, True)
        self.assert_matches("x in ['a', 'b']", {"x": "c"}, False)

    def test_empty_list_never_matches(self) -> None:
        self.assert_matches("x in []", {"x": 1}, False)

    def test_bool_does_not_match_numbers(self) -> None:
        self.assert_matches("x in [0, 1, 1.0]", {"x": True}, False)


class ContainmentTests(EvaluatorTests):
    def test_substring(self) -> None:
        self.assert_matches("x contains 'ell'", {"x": "hello"}, True)
        self.assert_matches("x contains 'ELL'", {"x": "hello"}, False)

    def test_sequence_elements_use_strict_equality(self) -> None:
        cases: list[tuple[list[Any], str, bool]] = [
            (["a", "b"], "'b'", True),
            (["abc"], "'b'", False),
            ([1, 2], "2.0", True),
            ([True], "1", False),
            ([1], "true", False),
            ([None], "null", True),
            ([], "null", False),
        ]
        for elements, literal, expected in cases:
            for sequence in (elements, tuple(elements)):
                with self.subTest(sequence=sequence, literal=literal):
                    self.assert_matches(f"x contains {literal}", {"x": sequence}, expected)

    def test_non_string_in_string_raises(self) -> None:
        for literal in ("1", "true", "null"):
            with self.subTest(literal=literal):
                self.assert_eval_error(f"x contains {literal}", {"x": "1 true null"})

    def test_other_container_types_raise(self) -> None:
        for container in (1, 1.5, True, None, {"a": 1}, {"a"}):
            with self.subTest(container=container):
                self.assert_eval_error("x contains 'a'", {"x": container})


class BooleanLogicTests(EvaluatorTests):
    def test_truth_tables(self) -> None:
        for left in (True, False):
            for right in (True, False):
                with self.subTest(left=left, right=right):
                    record = {"a": left, "b": right}

                    self.assert_matches(
                        "a == true AND b == true", record, left and right
                    )
                    self.assert_matches("a == true OR b == true", record, left or right)

    def test_not(self) -> None:
        self.assert_matches("NOT x == 1", {"x": 1}, False)
        self.assert_matches("NOT x == 1", {"x": 2}, True)
        self.assert_matches("NOT NOT x == 1", {"x": 1}, True)

    def test_short_circuit_skips_failing_right_side(self) -> None:
        record = {"x": 1, "bad": None}

        self.assert_matches("x == 2 AND bad < 1", record, False)
        self.assert_matches("x == 1 OR bad < 1", record, True)

    def test_right_side_is_evaluated_when_needed(self) -> None:
        record = {"x": 1, "bad": None}

        self.assert_eval_error("x == 1 AND bad < 1", record)
        self.assert_eval_error("x == 2 OR bad < 1", record)


class CompiledFilterTests(unittest.TestCase):
    def test_keeps_source_and_ast(self) -> None:
        source = "x == 1"
        expected_ast: Expr = equals_one("x")

        compiled = compile_filter(source)

        self.assertEqual(compiled.source, source)
        self.assertEqual(compiled.ast, expected_ast)

    def test_matches(self) -> None:
        compiled = compile_filter("age >= 18 AND tags contains 'admin'")

        self.assertIs(compiled.matches({"age": 30, "tags": ["admin"]}), True)
        self.assertIs(compiled.matches({"age": 10, "tags": ["admin"]}), False)

    def test_filter_records_keeps_order_and_identity(self) -> None:
        first = {"age": 20}
        second = {"age": 10}
        third = {"age": 30}

        selected = compile_filter("age > 15").filter_records(
            record for record in (first, second, third)
        )

        self.assertEqual(selected, [first, third])
        self.assertIs(selected[0], first)
        self.assertIs(selected[1], third)

    def test_invalid_source_raises_on_compile(self) -> None:
        with self.assertRaises(ParseError):
            compile_filter("x ==")


if __name__ == "__main__":
    unittest.main()
