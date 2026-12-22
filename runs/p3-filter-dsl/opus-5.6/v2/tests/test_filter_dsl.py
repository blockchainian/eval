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

# Deeper than Python's default recursion limit of 1000.
DEEP_NESTING = 20_000


def equals(field_name: str, literal_value: str | int | float | bool | None) -> ComparisonExpr:
    return ComparisonExpr(FieldRef((field_name,)), "==", Literal(literal_value))


def matches(source: str, record: dict[str, Any]) -> bool:
    return evaluate(parse(source), record)


class LexerTests(unittest.TestCase):
    def assert_single_token(self, source: str, token_type: TokenType, token_value: str) -> None:
        self.assertEqual(
            tokenize(source),
            [Token(token_type, token_value, 0), Token(TokenType.EOF, "", len(source))],
        )

    def assert_lex_error(self, source: str, position: int) -> None:
        with self.assertRaises(LexError) as caught:
            tokenize(source)
        self.assertEqual(caught.exception.position, position)


class LexerStructureTests(LexerTests):
    def test_empty_and_whitespace_sources_only_contain_eof(self) -> None:
        for source in ("", " \t\n\r"):
            with self.subTest(source=source):
                self.assertEqual(tokenize(source), [Token(TokenType.EOF, "", len(source))])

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

    def test_positions_with_and_without_whitespace(self) -> None:
        self.assertEqual(
            tokenize("a.b>=-7 \n and"),
            [
                Token(TokenType.IDENT, "a", 0),
                Token(TokenType.DOT, ".", 1),
                Token(TokenType.IDENT, "b", 2),
                Token(TokenType.GTE, ">=", 3),
                Token(TokenType.NUMBER, "-7", 5),
                Token(TokenType.AND, "and", 10),
                Token(TokenType.EOF, "", 13),
            ],
        )

    def test_unexpected_characters(self) -> None:
        cases = {"a = 1": 2, "a ! 1": 2, "@": 0, "a & b": 2, "é": 0, "aé": 1, "٣": 0, "\f": 0}
        for source, position in cases.items():
            with self.subTest(source=source):
                self.assert_lex_error(source, position)


class LexerWordTests(LexerTests):
    def test_identifiers(self) -> None:
        for identifier in ("a", "_", "_private", "Name9", "a_b", "android", "nullable", "IN_"):
            with self.subTest(identifier=identifier):
                self.assert_single_token(identifier, TokenType.IDENT, identifier)

    def test_operator_keywords_are_case_insensitive(self) -> None:
        keywords = {
            "and": TokenType.AND,
            "or": TokenType.OR,
            "not": TokenType.NOT,
            "in": TokenType.IN,
            "contains": TokenType.CONTAINS,
        }
        for keyword, token_type in keywords.items():
            for spelling in (keyword, keyword.upper(), keyword.title()):
                with self.subTest(spelling=spelling):
                    self.assertEqual(tokenize(spelling)[0].type, token_type)

    def test_literal_keywords_are_normalized_to_lowercase(self) -> None:
        keywords = {
            "true": TokenType.BOOL,
            "false": TokenType.BOOL,
            "null": TokenType.NULL,
        }
        for keyword, token_type in keywords.items():
            for spelling in (keyword, keyword.upper(), keyword.title()):
                with self.subTest(spelling=spelling):
                    self.assert_single_token(spelling, token_type, keyword)


class LexerStringTests(LexerTests):
    def test_quotes_and_escapes(self) -> None:
        strings = {
            '""': "",
            "''": "",
            '"hello"': "hello",
            "'hello'": "hello",
            "\"it's\"": "it's",
            "'say \"hi\"'": 'say "hi"',
            r'"\\"': "\\",
            r'"\""': '"',
            r"'\''": "'",
            r'"\'"': "'",
            r'"a\nb"': "a\nb",
            r'"a\tb"': "a\tb",
            r'"\\n"': "\\n",
            '"é and 中"': "é and 中",
        }
        for source, content in strings.items():
            with self.subTest(source=source):
                self.assert_single_token(source, TokenType.STRING, content)

    def test_unterminated_string_reports_opening_quote(self) -> None:
        for source in ('a == "abc', "a == 'abc\"", 'a == "', 'a == "abc\\', r'a == "abc\"'):
            with self.subTest(source=source):
                self.assert_lex_error(source, 5)

    def test_invalid_escape_reports_backslash(self) -> None:
        for source in (r'"ab\q"', r'"ab\r"', r"'ab\N'"):
            with self.subTest(source=source):
                self.assert_lex_error(source, 3)


class LexerNumberTests(LexerTests):
    def test_integers_and_decimals(self) -> None:
        for number in ("0", "42", "-7", "3.14", "-0.5", "007"):
            with self.subTest(number=number):
                self.assert_single_token(number, TokenType.NUMBER, number)

    def test_minus_without_digit_reports_minus(self) -> None:
        for source in ("a == -", "a == -x", "a == - 1", "a == -.5", "a == --1"):
            with self.subTest(source=source):
                self.assert_lex_error(source, 5)

    def test_trailing_dot_reports_dot(self) -> None:
        for source in ("3.", "3.x", "3. 5"):
            with self.subTest(source=source):
                self.assert_lex_error(source, 1)


class ParserComparisonTests(unittest.TestCase):
    def test_scalar_operators(self) -> None:
        for operator in ("==", "!=", "<", "<=", ">", ">=", "contains"):
            with self.subTest(operator=operator):
                self.assertEqual(
                    parse(f"x {operator} 1"),
                    ComparisonExpr(FieldRef(("x",)), operator, Literal(1)),
                )

    def test_word_operators_are_normalized_to_lowercase(self) -> None:
        self.assertEqual(
            parse("x CONTAINS 'a'"),
            ComparisonExpr(FieldRef(("x",)), "contains", Literal("a")),
        )
        self.assertEqual(
            parse("x IN []"),
            ComparisonExpr(FieldRef(("x",)), "in", ListLiteral(())),
        )

    def test_literals_keep_their_python_type(self) -> None:
        literals: dict[str, str | int | float | bool | None] = {
            "'1'": "1",
            "42": 42,
            "-7": -7,
            "1.0": 1.0,
            "-0.5": -0.5,
            "TRUE": True,
            "false": False,
            "Null": None,
        }
        for source, expected_value in literals.items():
            with self.subTest(source=source):
                comparison = parse(f"x == {source}")

                assert isinstance(comparison, ComparisonExpr)
                assert isinstance(comparison.value, Literal)
                self.assertEqual(comparison.value.value, expected_value)
                self.assertIs(type(comparison.value.value), type(expected_value))

    def test_dotted_field_path(self) -> None:
        self.assertEqual(
            parse("user.address . city == 'Paris'"),
            ComparisonExpr(FieldRef(("user", "address", "city")), "==", Literal("Paris")),
        )

    def test_list_literals(self) -> None:
        lists = {
            "[]": (),
            "[1]": (Literal(1),),
            "[1, 'a', null, true, 2.5]": (
                Literal(1),
                Literal("a"),
                Literal(None),
                Literal(True),
                Literal(2.5),
            ),
        }
        for source, items in lists.items():
            with self.subTest(source=source):
                self.assertEqual(
                    parse(f"x in {source}"),
                    ComparisonExpr(FieldRef(("x",)), "in", ListLiteral(items)),
                )


class ParserBooleanTests(unittest.TestCase):
    a = equals("a", 1)
    b = equals("b", 2)
    c = equals("c", 3)

    def test_boolean_structure(self) -> None:
        a, b, c = self.a, self.b, self.c
        expressions: dict[str, Expr] = {
            # Precedence
            "a == 1 OR b == 2 AND c == 3": BinaryExpr("OR", a, BinaryExpr("AND", b, c)),
            "a == 1 AND b == 2 OR c == 3": BinaryExpr("OR", BinaryExpr("AND", a, b), c),
            "NOT a == 1 AND b == 2": BinaryExpr("AND", UnaryExpr("NOT", a), b),
            # Associativity
            "a == 1 and b == 2 and c == 3": BinaryExpr("AND", BinaryExpr("AND", a, b), c),
            "a == 1 or b == 2 or c == 3": BinaryExpr("OR", BinaryExpr("OR", a, b), c),
            # Grouping
            "(a == 1 OR b == 2) AND c == 3": BinaryExpr("AND", BinaryExpr("OR", a, b), c),
            "a == 1 AND (b == 2 AND c == 3)": BinaryExpr("AND", a, BinaryExpr("AND", b, c)),
            "not (a == 1 or b == 2)": UnaryExpr("NOT", BinaryExpr("OR", a, b)),
            "(((a == 1)))": a,
            # Chained NOT
            "NOT not a == 1": UnaryExpr("NOT", UnaryExpr("NOT", a)),
        }
        for source, expected_expr in expressions.items():
            with self.subTest(source=source):
                self.assertEqual(parse(source), expected_expr)

    def test_nodes_are_immutable(self) -> None:
        with self.assertRaises(FrozenInstanceError):
            self.a.operator = "!="  # type: ignore[misc]


class ParserErrorTests(unittest.TestCase):
    def test_syntax_errors_report_offending_token(self) -> None:
        cases = {
            # Missing input
            "": 0,
            "   ": 3,
            "x": 1,
            "x ==": 4,
            "x in": 4,
            "a == 1 AND": 10,
            "NOT": 3,
            # Wrong right-hand side
            "x == [1]": 5,
            "x contains [1]": 11,
            "x in 1": 5,
            "x == y": 5,
            "x in [y]": 6,
            "x in [[1]]": 6,
            # Lists
            "x in [1,]": 8,
            "x in [,1]": 6,
            "x in [1 2]": 8,
            "x in [1": 7,
            "x in [1,": 8,
            "x in [": 6,
            # Parentheses
            "(x == 1": 7,
            "()": 1,
            "x == 1)": 6,
            # Field references
            "1 == x": 0,
            "x. == 1": 3,
            ".x == 1": 0,
            "x.in == 1": 2,
            # Trailing and misplaced tokens
            "x == 1 y": 7,
            "x == 1 == 2": 7,
            "x NOT in [1]": 2,
            "AND x == 1": 0,
        }
        for source, position in cases.items():
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as caught:
                    parse(source)
                self.assertEqual(caught.exception.position, position)

    def test_lexer_errors_propagate(self) -> None:
        with self.assertRaises(LexError) as caught:
            parse("x = 1")
        self.assertEqual(caught.exception.position, 2)

    def test_integer_beyond_python_digit_limit(self) -> None:
        with self.assertRaises(ParseError) as caught:
            parse("x == " + "9" * 10_000)
        self.assertEqual(caught.exception.position, 5)


class EvaluatorTests(unittest.TestCase):
    def assert_matches(self, record: dict[str, Any], expected_results: dict[str, bool]) -> None:
        for source, expected_result in expected_results.items():
            with self.subTest(source=source):
                self.assertIs(matches(source, record), expected_result)

    def assert_eval_errors(self, record: dict[str, Any], sources: tuple[str, ...]) -> None:
        for source in sources:
            with self.subTest(source=source):
                with self.assertRaises(EvalError):
                    matches(source, record)


class FieldResolutionTests(EvaluatorTests):
    def test_nested_fields(self) -> None:
        self.assert_matches(
            {"user": {"address": {"city": "Paris"}}, "name": "Ann"},
            {
                "user.address.city == 'Paris'": True,
                "user.address.zip != 'x'": True,
                "user.address.zip == 'x'": False,
                "user.phone.home == 'x'": False,
                "name.length == 3": False,
            },
        )

    def test_missing_field(self) -> None:
        self.assert_matches(
            {},
            {
                "x == null": False,
                "x == 1": False,
                "x != null": True,
                "x != 1": True,
                "x < 1": False,
                "x <= 1": False,
                "x > 1": False,
                "x >= null": False,
                "x in [null]": False,
                "x contains 1": False,
            },
        )

    def test_null_field(self) -> None:
        self.assert_matches(
            {"x": None},
            {
                "x == null": True,
                "x != null": False,
                "x == false": False,
                "x == 0": False,
                "x in [null]": True,
                "x.y != null": True,
            },
        )


class EqualityTests(EvaluatorTests):
    def test_bool_never_equals_number(self) -> None:
        self.assert_matches(
            {"yes": True, "no": False, "one": 1, "zero": 0, "one_float": 1.0},
            {
                "yes == true": True,
                "yes == 1": False,
                "yes == 1.0": False,
                "yes != 1": True,
                "no == false": True,
                "no == 0": False,
                "one == true": False,
                "one_float == true": False,
                "zero == false": False,
                "zero != false": True,
            },
        )

    def test_int_equals_float(self) -> None:
        self.assert_matches(
            {"one": 1, "one_float": 1.0},
            {"one == 1.0": True, "one_float == 1": True, "one != 1.0": False, "one == '1'": False},
        )

    def test_in_uses_strict_equality(self) -> None:
        self.assert_matches(
            {"yes": True, "one": 1, "name": "a", "tags": ["a"]},
            {
                "yes in [1, 1.0]": False,
                "yes in [1, true]": True,
                "one in [true]": False,
                "one in [2, 1.0]": True,
                "name in ['b', 'a']": True,
                "name in ['abc']": False,
                "name in []": False,
                "tags in ['a']": False,
            },
        )


class OrderingTests(EvaluatorTests):
    def test_numbers(self) -> None:
        self.assert_matches(
            {"x": 2, "y": 2.5},
            {
                "x < 3": True,
                "x < 2": False,
                "x <= 2.0": True,
                "x > 1.5": True,
                "x > 2": False,
                "x >= 3": False,
                "y >= 2.5": True,
                "y < -1": False,
            },
        )

    def test_strings(self) -> None:
        self.assert_matches(
            {"x": "b"},
            {
                "x < 'c'": True,
                "x <= 'b'": True,
                "x > 'b'": False,
                "x >= 'a'": True,
                "x > 'B'": True,
            },
        )

    def test_incompatible_types(self) -> None:
        record = {"n": 1, "s": "1", "b": True, "none": None, "items": [1], "mapping": {}}
        self.assert_eval_errors(
            record,
            (
                "n < '1'",
                "s < 1",
                "b < 2",
                "n >= true",
                "b >= true",
                "none < 1",
                "none <= null",
                "n > null",
                "items < 1",
                "mapping > 1",
            ),
        )


class ContainsTests(EvaluatorTests):
    def test_string(self) -> None:
        self.assert_matches(
            {"x": "hello"},
            {"x contains 'ell'": True, "x contains ''": True, "x contains 'z'": False},
        )

    def test_list_and_tuple_use_strict_equality(self) -> None:
        for sequence in ([1, "abc", None], (1, "abc", None)):
            with self.subTest(sequence_type=type(sequence)):
                self.assert_matches(
                    {"x": sequence},
                    {
                        "x contains 1.0": True,
                        "x contains true": False,
                        "x contains 'abc'": True,
                        "x contains 'a'": False,
                        "x contains null": True,
                    },
                )

    def test_unsupported_types(self) -> None:
        self.assert_eval_errors(
            {"s": "1", "n": 1, "b": True, "none": None, "mapping": {"a": 1}, "group": {"a"}},
            (
                "s contains 1",
                "s contains null",
                "n contains 1",
                "b contains true",
                "none contains null",
                "mapping contains 'a'",
                "group contains 'a'",
            ),
        )


class BooleanLogicTests(EvaluatorTests):
    def test_truth_tables(self) -> None:
        self.assert_matches(
            {"t": True, "f": False},
            {
                "NOT t == true": False,
                "NOT NOT t == true": True,
                "t == true AND t == true": True,
                "t == true AND f == true": False,
                "f == true AND t == true": False,
                "t == true OR f == true": True,
                "f == true OR t == true": True,
                "f == true OR f == true": False,
                "NOT (f == true OR f == true) AND t == true": True,
                "f == true AND t == true OR t == true": True,
                "(t == true OR t == true) AND f == true": False,
            },
        )

    def test_short_circuit_skips_failing_right_operand(self) -> None:
        self.assert_matches(
            {"x": 1},
            {
                "x == 2 AND x < 'a'": False,
                "x == 1 OR x < 'a'": True,
                "x == 2 AND x < 'a' AND x < 'b'": False,
                "NOT (x == 1 OR x < 'a')": False,
            },
        )

    def test_right_operand_is_evaluated_when_needed(self) -> None:
        self.assert_eval_errors(
            {"x": 1},
            ("x == 1 AND x < 'a'", "x == 2 OR x < 'a'", "x < 'a' OR x == 1"),
        )


class DeepExpressionTests(unittest.TestCase):
    def test_expressions_deeper_than_recursion_limit(self) -> None:
        sources = {
            "and chain": " AND ".join(["x == 1"] * DEEP_NESTING),
            "or chain": " OR ".join(["x == 2"] * (DEEP_NESTING - 1) + ["x == 1"]),
            "not chain": "NOT " * DEEP_NESTING + "x == 1",
            "parentheses": "(" * DEEP_NESTING + "x == 1" + ")" * DEEP_NESTING,
            "right nesting": "x == 1 AND (" * DEEP_NESTING + "x == 1" + ")" * DEEP_NESTING,
        }
        for shape, source in sources.items():
            with self.subTest(shape=shape):
                self.assertIs(compile_filter(source).matches({"x": 1}), True)


class CompiledFilterTests(unittest.TestCase):
    def test_compile_keeps_source_and_ast(self) -> None:
        compiled_filter = compile_filter("x == 1")

        self.assertEqual(compiled_filter.source, "x == 1")
        self.assertEqual(compiled_filter.ast, equals("x", 1))

    def test_compile_rejects_invalid_source(self) -> None:
        with self.assertRaises(ParseError):
            compile_filter("x ==")

    def test_compiled_filter_is_immutable(self) -> None:
        compiled_filter = compile_filter("x == 1")

        with self.assertRaises(FrozenInstanceError):
            compiled_filter.source = "x == 2"  # type: ignore[misc]

    def test_matches(self) -> None:
        compiled_filter = compile_filter("age >= 18 AND tags contains 'admin'")

        self.assertIs(compiled_filter.matches({"age": 20, "tags": ["admin"]}), True)
        self.assertIs(compiled_filter.matches({"age": 17, "tags": ["admin"]}), False)

    def test_filter_records_keeps_order_and_identity(self) -> None:
        records = [{"x": 3}, {"x": 1}, {}, {"x": 2}]

        matching_records = compile_filter("x > 1").filter_records(iter(records))

        self.assertEqual(matching_records, [{"x": 3}, {"x": 2}])
        self.assertIs(matching_records[0], records[0])

    def test_filter_records_propagates_eval_error(self) -> None:
        with self.assertRaises(EvalError):
            compile_filter("x > 1").filter_records([{"x": 2}, {"x": "a"}])


class ErrorTests(unittest.TestCase):
    def test_positioned_errors(self) -> None:
        for error_type in (LexError, ParseError):
            with self.subTest(error_type=error_type):
                error = error_type("Broken", 4)

                self.assertIsInstance(error, FilterError)
                self.assertEqual(error.message, "Broken")
                self.assertEqual(error.position, 4)
                self.assertEqual(str(error), "Broken at position 4")

    def test_eval_error(self) -> None:
        error = EvalError("Broken")

        self.assertIsInstance(error, FilterError)
        self.assertEqual(error.message, "Broken")
        self.assertEqual(str(error), "Broken")


if __name__ == "__main__":
    unittest.main()
