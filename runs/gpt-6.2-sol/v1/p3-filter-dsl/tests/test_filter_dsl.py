import unittest
from collections import UserDict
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


class LexerTests(unittest.TestCase):
    def test_all_token_types_and_keyword_values(self) -> None:
        cases = [
            ("_User2", TokenType.IDENT, "_User2"),
            ('"text"', TokenType.STRING, "text"),
            ("5", TokenType.NUMBER, "5"),
            ("TrUe", TokenType.BOOL, "true"),
            ("FaLsE", TokenType.BOOL, "false"),
            ("NuLl", TokenType.NULL, "null"),
            ("(", TokenType.LPAREN, "("),
            (")", TokenType.RPAREN, ")"),
            ("[", TokenType.LBRACKET, "["),
            ("]", TokenType.RBRACKET, "]"),
            (",", TokenType.COMMA, ","),
            (".", TokenType.DOT, "."),
            ("==", TokenType.EQ, "=="),
            ("!=", TokenType.NEQ, "!="),
            ("<", TokenType.LT, "<"),
            ("<=", TokenType.LTE, "<="),
            (">", TokenType.GT, ">"),
            (">=", TokenType.GTE, ">="),
            ("aNd", TokenType.AND, "aNd"),
            ("oR", TokenType.OR, "oR"),
            ("nOt", TokenType.NOT, "nOt"),
            ("iN", TokenType.IN, "iN"),
            ("CoNtAiNs", TokenType.CONTAINS, "CoNtAiNs"),
            ("and_more", TokenType.IDENT, "and_more"),
        ]
        source = " \t\n\r".join(lexeme for lexeme, _, _ in cases)
        expected = []
        position = 0
        for lexeme, kind, value in cases:
            expected.append(Token(kind, value, position))
            position += len(lexeme) + 4
        expected.append(Token(TokenType.EOF, "", len(source)))
        self.assertEqual(tokenize(source), expected)

    def test_strings_and_all_escapes_in_both_quote_styles(self) -> None:
        escapes = r"""\\\"\'\n\t"""
        for quote in ('"', "'"):
            with self.subTest(quote=quote):
                self.assertEqual(
                    tokenize(f" {quote}{escapes}{quote}")[0],
                    Token(TokenType.STRING, "\\\"'\n\t", 1),
                )

    def test_numbers_keep_their_source_text(self) -> None:
        source = "0 42 -7 3.14 -0.5"
        self.assertEqual(
            tokenize(source)[:-1],
            [
                Token(TokenType.NUMBER, "0", 0),
                Token(TokenType.NUMBER, "42", 2),
                Token(TokenType.NUMBER, "-7", 5),
                Token(TokenType.NUMBER, "3.14", 8),
                Token(TokenType.NUMBER, "-0.5", 13),
            ],
        )

    def test_lex_error_positions(self) -> None:
        cases = [
            ('x == "unfinished', 5),
            ("  'unfinished\\", 2),
            (r"x == '\q'", 6),
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == 3.", 6),
            ("x == 1 @", 7),
            ("xé", 1),
            ("x\u00a0", 1),
            ("'é' @", 4),
        ]
        for source, position in cases:
            with self.subTest(source=source):
                with self.assertRaises(LexError) as error:
                    tokenize(source)
                self.assertEqual(error.exception.position, position)
                self.assertIsInstance(error.exception, FilterError)
                self.assertTrue(error.exception.message)


class ParserTests(unittest.TestCase):
    def test_precedence_and_nested_parentheses(self) -> None:
        a = ComparisonExpr(FieldRef(("a",)), "==", Literal(1))
        b = ComparisonExpr(FieldRef(("b",)), "==", Literal(2))
        c = ComparisonExpr(FieldRef(("c",)), "==", Literal(3))
        self.assertEqual(
            parse("a == 1 oR nOt b == 2 aNd c == 3"),
            BinaryExpr("OR", a, BinaryExpr("AND", UnaryExpr("NOT", b), c)),
        )
        self.assertEqual(
            parse("NOT ((a == 1 OR b == 2) AND (NOT NOT c == 3))"),
            UnaryExpr(
                "NOT",
                BinaryExpr("AND", BinaryExpr("OR", a, b), UnaryExpr("NOT", UnaryExpr("NOT", c))),
            ),
        )

    def test_boolean_operators_are_left_associative(self) -> None:
        a = parse("a == 1")
        b = parse("b == 2")
        c = parse("c == 3")
        for operator in ("AND", "OR"):
            with self.subTest(operator=operator):
                self.assertEqual(
                    parse(f"a == 1 {operator} b == 2 {operator} c == 3"),
                    BinaryExpr(operator, BinaryExpr(operator, a, b), c),
                )

    def test_dotted_field_and_operator_specific_literals(self) -> None:
        field = FieldRef(("user", "profile", "_tag"))
        self.assertEqual(
            parse("user.profile._tag In ['a', -2, -3.5, FALSE, NULL]"),
            ComparisonExpr(field, "in", ListLiteral(tuple(map(Literal, ("a", -2, -3.5, False, None))))),
        )
        self.assertEqual(parse("user.profile._tag in []"), ComparisonExpr(field, "in", ListLiteral(())))
        self.assertEqual(
            parse("user.profile._tag CoNtAiNs 'a'"),
            ComparisonExpr(field, "contains", Literal("a")),
        )
        for text, expected_type in (("1", int), ("1.0", float), ("true", bool)):
            with self.subTest(text=text):
                expr = parse(f"x == {text}")
                self.assertIsInstance(expr, ComparisonExpr)
                self.assertIsInstance(expr.value, Literal)
                self.assertIs(type(expr.value.value), expected_type)

    def test_parse_error_positions(self) -> None:
        cases = [
            ("", 0),
            ("  \n", 3),
            ("x ==", 4),
            ("x", 1),
            ("x == [1]", 5),
            ("x contains []", 11),
            ("x in 1", 5),
            ("x in [1,]", 8),
            ("x in [[1]]", 6),
            ("(x == 1", 7),
            ("x in [1", 7),
            ("x == 1 y == 2", 7),
            ("x. == 1", 3),
            ("x in [1 2]", 8),
        ]
        for source, position in cases:
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as error:
                    parse(source)
                self.assertEqual(error.exception.position, position)
                self.assertIsInstance(error.exception, FilterError)
                self.assertTrue(error.exception.message)

    def test_long_integers_are_converted_without_the_decimal_digit_limit(self) -> None:
        expr = parse("x == -" + "1" + "0" * 4500)
        self.assertEqual(expr, ComparisonExpr(FieldRef(("x",)), "==", Literal(-(10 ** 4500))))


class EvaluatorTests(unittest.TestCase):
    def test_nested_mapping_resolution_and_missing_values(self) -> None:
        expr = parse("user.profile.name == 'Ada'")
        self.assertTrue(evaluate(expr, UserDict({"user": UserDict({"profile": {"name": "Ada"}})})))
        self.assertFalse(evaluate(expr, {"user": {"profile": ["Ada"]}}))
        self.assertFalse(evaluate(expr, {"user.profile.name": "Ada"}))

        for query, missing, present_null in (
            ("x == null", False, True),
            ("x != null", True, False),
            ("x == 1", False, False),
            ("x != 1", True, True),
            ("x in [null]", False, True),
        ):
            with self.subTest(query=query):
                expr = parse(query)
                self.assertIs(evaluate(expr, {}), missing)
                self.assertIs(evaluate(expr, {"x": None}), present_null)
        for query in ("x < 1", "x <= 1", "x > 1", "x >= 1", "x contains 1"):
            with self.subTest(query=query):
                self.assertFalse(evaluate(parse(query), {}))

    def test_strict_equality(self) -> None:
        for field, rhs, equal in (
            (True, "1", False),
            (True, "1.0", False),
            (False, "0", False),
            (1, "true", False),
            (0.0, "false", False),
            (1, "1.0", True),
            (1.0, "1", True),
            (True, "true", True),
            ("1", "'1'", True),
            ("1", "1", False),
            ([1], "1", False),
        ):
            with self.subTest(field=field, rhs=rhs):
                self.assertIs(evaluate(parse(f"x == {rhs}"), {"x": field}), equal)
                self.assertIs(evaluate(parse(f"x != {rhs}"), {"x": field}), not equal)

    def test_numeric_and_string_ordering(self) -> None:
        for query, field, expected in (
            ("x < 2.5", 2, True),
            ("x <= 2", 2.0, True),
            ("x > -3", -2.5, True),
            ("x >= 0.0", -1, False),
            ("x < 'beta'", "alpha", True),
            ("x <= 'a'", "a", True),
            ("x > 'Z'", "a", True),
            ("x >= 'b'", "a", False),
        ):
            with self.subTest(query=query, field=field):
                self.assertIs(evaluate(parse(query), {"x": field}), expected)

    def test_incompatible_ordering_raises(self) -> None:
        cases: list[tuple[Any, str]] = [
            (True, "1"),
            (1, "false"),
            (None, "null"),
            ("1", "1"),
            (1, "'1'"),
            ([], "1"),
            ({}, "1"),
        ]
        for field, rhs in cases:
            with self.subTest(field=field, rhs=rhs):
                with self.assertRaises(EvalError):
                    evaluate(parse(f"x < {rhs}"), {"x": field})

    def test_membership_and_containment_use_strict_equality(self) -> None:
        for query, field, expected in (
            ("x in [1, 0]", True, False),
            ("x in [false, true]", 1, False),
            ("x in [1.0, false]", 1, True),
            ("x in []", None, False),
            ("x contains 'pha'", "alpha", True),
            ("x contains 'Alpha'", "alpha", False),
            ("x contains ''", "", True),
            ("x contains true", [1], False),
            ("x contains 0", (False,), False),
            ("x contains 1.0", ("1", 1), True),
            ("x contains null", [None], True),
            ("x contains null", (), False),
        ):
            with self.subTest(query=query, field=field):
                self.assertIs(evaluate(parse(query), {"x": field}), expected)

    def test_invalid_containment_types_raise(self) -> None:
        for field in ("1", 1, False, None, {"x": 1}, {1}):
            with self.subTest(field=field):
                with self.assertRaises(EvalError):
                    evaluate(parse("x contains 1"), {"x": field})

    def test_boolean_short_circuit_skips_errors(self) -> None:
        record = {"x": 1, "bad": None}
        self.assertFalse(evaluate(parse("x == 0 AND bad < 1"), record))
        self.assertTrue(evaluate(parse("x == 1 OR bad < 1"), record))
        self.assertTrue(evaluate(parse("NOT (x == 0 AND bad < 1)"), record))
        for query in ("x == 1 AND bad < 1", "x == 0 OR bad < 1", "NOT bad < 1"):
            with self.subTest(query=query):
                with self.assertRaises(EvalError):
                    evaluate(parse(query), record)


class CompiledFilterTests(unittest.TestCase):
    def test_compilation_and_filtering_preserve_source_order_and_records(self) -> None:
        source = "  active == true AND score >= 2  "
        compiled = compile_filter(source)
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, source)
        self.assertEqual(compiled.ast, parse(source))
        records = [
            {"active": True, "score": 3},
            {"active": 1, "score": 4},
            {"active": True, "score": 2},
            {"active": True},
        ]
        self.assertTrue(compiled.matches(records[0]))
        self.assertFalse(compiled.matches(records[1]))
        result = compiled.filter_records(iter(records))
        self.assertEqual(result, [records[0], records[2]])
        self.assertIs(result[0], records[0])
        self.assertIs(result[1], records[2])

    def test_ast_tokens_and_compiled_filters_are_frozen(self) -> None:
        compiled = compile_filter("NOT x in [1] OR y == 2")
        comparison = parse("x in [1]")
        self.assertIsInstance(comparison, ComparisonExpr)
        self.assertIsInstance(comparison.value, ListLiteral)
        for obj, attribute in (
            (compiled, "source"),
            (compiled.ast, "left"),
            (parse("NOT x == 1"), "operand"),
            (comparison, "operator"),
            (comparison.field, "path"),
            (comparison.value, "items"),
            (comparison.value.items[0], "value"),
            (tokenize("x")[0], "position"),
        ):
            with self.subTest(node=type(obj).__name__):
                with self.assertRaises(FrozenInstanceError):
                    setattr(obj, attribute, None)


if __name__ == "__main__":
    unittest.main()
