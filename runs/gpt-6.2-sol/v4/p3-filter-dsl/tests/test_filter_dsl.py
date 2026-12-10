from collections import UserDict
from collections.abc import Mapping
from dataclasses import FrozenInstanceError
from typing import Any
import unittest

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
    def test_all_token_types_and_keyword_casing(self) -> None:
        source = "\t(_field2.part <= -7 aNd value >= -0.5)\nOR nOt x iN [0, 42, 3.14, TrUe, FALSE, NuLl]\rx CoNtAiNs 'hi' == != < >"
        expected = [
            (TokenType.LPAREN, "("),
            (TokenType.IDENT, "_field2"),
            (TokenType.DOT, "."),
            (TokenType.IDENT, "part"),
            (TokenType.LTE, "<="),
            (TokenType.NUMBER, "-7"),
            (TokenType.AND, "aNd"),
            (TokenType.IDENT, "value"),
            (TokenType.GTE, ">="),
            (TokenType.NUMBER, "-0.5"),
            (TokenType.RPAREN, ")"),
            (TokenType.OR, "OR"),
            (TokenType.NOT, "nOt"),
            (TokenType.IDENT, "x"),
            (TokenType.IN, "iN"),
            (TokenType.LBRACKET, "["),
            (TokenType.NUMBER, "0"),
            (TokenType.COMMA, ","),
            (TokenType.NUMBER, "42"),
            (TokenType.COMMA, ","),
            (TokenType.NUMBER, "3.14"),
            (TokenType.COMMA, ","),
            (TokenType.BOOL, "true"),
            (TokenType.COMMA, ","),
            (TokenType.BOOL, "false"),
            (TokenType.COMMA, ","),
            (TokenType.NULL, "null"),
            (TokenType.RBRACKET, "]"),
            (TokenType.IDENT, "x"),
            (TokenType.CONTAINS, "CoNtAiNs"),
            (TokenType.STRING, "hi"),
            (TokenType.EQ, "=="),
            (TokenType.NEQ, "!="),
            (TokenType.LT, "<"),
            (TokenType.GT, ">"),
            (TokenType.EOF, ""),
        ]

        tokens = tokenize(source)
        self.assertEqual([(token.type, token.value) for token in tokens], expected)
        self.assertEqual({token.type for token in tokens}, set(TokenType))
        self.assertEqual(tokens[-1].position, len(source))

    def test_keyword_prefix_is_an_identifier(self) -> None:
        self.assertEqual(tokenize(" and2")[0], Token(TokenType.IDENT, "and2", 1))

    def test_strings_decode_each_escape_in_both_quote_styles(self) -> None:
        for quote in ("'", '"'):
            with self.subTest(quote=quote):
                source = "  " + quote + r"""é\\\"\'\n\t""" + quote
                self.assertEqual(tokenize(source)[0], Token(TokenType.STRING, "é\\\"'\n\t", 2))

    def test_lex_error_positions(self) -> None:
        cases = [
            ('x == "unterminated', 5),
            ("x == 'unfinished\\", 5),
            (r'x == "é\q"', 7),
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == 3.", 6),
            ("x == 1 @", 7),
            ("aé == 1", 1),
        ]
        for source, position in cases:
            with self.subTest(source=source), self.assertRaises(LexError) as caught:
                tokenize(source)

            self.assertEqual(caught.exception.position, position)
            self.assertIsInstance(caught.exception, FilterError)
            self.assertTrue(caught.exception.message)


class ParserTests(unittest.TestCase):
    def test_precedence_and_case_normalization(self) -> None:
        a = parse("a == 1")
        b = parse("b == 2")
        c = parse("c == 3")

        self.assertEqual(
            parse("a == 1 oR b == 2 AnD nOt c == 3"),
            BinaryExpr("OR", a, BinaryExpr("AND", b, UnaryExpr("NOT", c))),
        )

    def test_both_binary_operators_are_left_associative(self) -> None:
        a = parse("a == 1")
        b = parse("b == 2")
        c = parse("c == 3")

        for op in ("AND", "OR"):
            with self.subTest(operator=op):
                self.assertEqual(
                    parse(f"a == 1 {op} b == 2 {op} c == 3"),
                    BinaryExpr(op, BinaryExpr(op, a, b), c),
                )

    def test_nested_parentheses_and_chained_not(self) -> None:
        a = parse("a == 1")
        b = parse("b == 2")
        c = parse("c == 3")

        self.assertEqual(
            parse("NOT NOT ((a == 1 OR (b == 2)) AND c == 3)"),
            UnaryExpr("NOT", UnaryExpr("NOT", BinaryExpr("AND", BinaryExpr("OR", a, b), c))),
        )

    def test_dotted_path_and_list_literal_types(self) -> None:
        expr = parse("User.profile._age In [-7, 1.25, 'hi', TRUE, null]")
        self.assertEqual(
            expr,
            ComparisonExpr(
                FieldRef(("User", "profile", "_age")),
                "in",
                ListLiteral((Literal(-7), Literal(1.25), Literal("hi"), Literal(True), Literal(None))),
            ),
        )
        self.assertIsInstance(expr, ComparisonExpr)
        self.assertIsInstance(expr.value, ListLiteral)
        self.assertEqual(
            [type(item.value) for item in expr.value.items],
            [int, float, str, bool, type(None)],
        )
        self.assertEqual(parse("x IN []"), ComparisonExpr(FieldRef(("x",)), "in", ListLiteral(())))
        self.assertEqual(
            parse("x CoNtAiNs false"),
            ComparisonExpr(FieldRef(("x",)), "contains", Literal(False)),
        )

    def test_integer_larger_than_python_default_conversion_limit(self) -> None:
        self.assertEqual(
            parse("x == -1" + "0" * 4500),
            ComparisonExpr(FieldRef(("x",)), "==", Literal(-(10 ** 4500))),
        )

    def test_syntax_error_positions(self) -> None:
        cases = [
            ("", 0),
            ("  ", 2),
            ("x ==", 4),
            ("x == [1]", 5),
            ("x in 1", 5),
            ("x contains [1]", 11),
            ("x in [1,]", 8),
            ("(x == 1", 7),
            ("x in [1", 7),
            ("x == 1 y", 7),
            ("x. == 1", 3),
            ("x 1", 2),
            ("x == y", 5),
            ("x in [[1]]", 6),
        ]
        for source, position in cases:
            with self.subTest(source=source), self.assertRaises(ParseError) as caught:
                parse(source)

            self.assertEqual(caught.exception.position, position)
            self.assertIsInstance(caught.exception, FilterError)
            self.assertTrue(caught.exception.message)

    def test_ast_nodes_are_frozen(self) -> None:
        comparison = ComparisonExpr(FieldRef(("x",)), "in", ListLiteral((Literal(1),)))
        unary = UnaryExpr("NOT", comparison)
        binary = BinaryExpr("OR", unary, comparison)
        nodes_and_fields = [
            (comparison.field, "path"),
            (Literal(1), "value"),
            (comparison.value, "items"),
            (comparison, "operator"),
            (unary, "operand"),
            (binary, "left"),
        ]
        for node, field in nodes_and_fields:
            with self.subTest(node=type(node)), self.assertRaises(FrozenInstanceError):
                setattr(node, field, None)


class EvaluatorTests(unittest.TestCase):
    def assert_evaluates(self, source: str, record: Mapping[str, Any], expected: bool) -> None:
        with self.subTest(source=source, record=record):
            self.assertIs(evaluate(parse(source), record), expected)

    def test_nested_mappings_and_missing_versus_null(self) -> None:
        self.assert_evaluates("x.y == null", UserDict({"x": UserDict({"y": None})}), True)
        self.assert_evaluates("x.y != null", {"x": {"y": None}}, False)
        self.assert_evaluates("x.y == 1", {"x": {"y": 1}}, True)

        for record in ({}, {"x": {}}, {"x": None}, {"x": [{"y": None}]}):
            self.assert_evaluates("x.y == null", record, False)
            self.assert_evaluates("x.y != null", record, True)
            self.assert_evaluates("x.y < 2", record, False)
            self.assert_evaluates("x.y IN [null]", record, False)
            self.assert_evaluates("x.y CONTAINS null", record, False)

    def test_strict_equality(self) -> None:
        for source, value, expected in [
            ("x == 1", True, False),
            ("x != 1", True, True),
            ("x != 0", False, True),
            ("x == 1.0", True, False),
            ("x == 1.0", 1, True),
            ("x == 1", 1.0, True),
            ("x == true", 1, False),
            ("x == true", True, True),
            ("x == '1'", 1, False),
        ]:
            self.assert_evaluates(source, {"x": value}, expected)

    def test_ordering(self) -> None:
        for source, value, expected in [
            ("x < 2.5", 2, True),
            ("x <= 2", 2.0, True),
            ("x > 2", 2, False),
            ("x >= -2.5", -2, True),
            ("x < 'banana'", "apple", True),
            ("x <= 'apple'", "apple", True),
            ("x > 'apple'", "banana", True),
            ("x >= 'banana'", "apple", False),
        ]:
            self.assert_evaluates(source, {"x": value}, expected)

    def test_invalid_ordering(self) -> None:
        for value in (True, None, "1", [1], {"y": 1}):
            with self.subTest(value=value), self.assertRaises(EvalError) as caught:
                evaluate(parse("x < 2"), {"x": value})

            self.assertIsInstance(caught.exception, FilterError)
            self.assertTrue(caught.exception.message)

        for source in ("x < true", "x < null", "x < '1'"):
            with self.subTest(source=source), self.assertRaises(EvalError):
                evaluate(parse(source), {"x": 1})

    def test_membership_uses_strict_equality(self) -> None:
        self.assert_evaluates("x in [1, 0.0]", {"x": False}, False)
        self.assert_evaluates("x in [1, 0.0]", {"x": True}, False)
        self.assert_evaluates("x in [true]", {"x": 1}, False)
        self.assert_evaluates("x in [1.0, true]", {"x": 1}, True)
        self.assert_evaluates("x in [null]", {"x": None}, True)
        self.assert_evaluates("x in []", {"x": None}, False)

    def test_containment(self) -> None:
        self.assert_evaluates("x contains 'cat'", {"x": "concatenate"}, True)
        self.assert_evaluates("x contains 'CAT'", {"x": "concatenate"}, False)

        for sequence in ([True, 0.0, None], (True, 0.0, None)):
            self.assert_evaluates("x contains 1", {"x": sequence}, False)
            self.assert_evaluates("x contains 0", {"x": sequence}, True)
            self.assert_evaluates("x contains false", {"x": sequence}, False)
            self.assert_evaluates("x contains true", {"x": sequence}, True)
            self.assert_evaluates("x contains null", {"x": sequence}, True)

    def test_invalid_containment(self) -> None:
        for value in ("123", 1, True, None, {"1": True}, {"1"}):
            with self.subTest(value=value), self.assertRaises(EvalError):
                evaluate(parse("x contains 1"), {"x": value})

    def test_boolean_short_circuit_and_not(self) -> None:
        record = {"x": 1, "y": None}
        self.assert_evaluates("x == 2 AND y < 0", record, False)
        self.assert_evaluates("x == 1 OR y < 0", record, True)
        self.assert_evaluates("NOT (x == 2 AND y < 0)", record, True)
        self.assert_evaluates("NOT NOT x == 1", record, True)

        for source in ("x == 1 AND y < 0", "x == 2 OR y < 0"):
            with self.subTest(source=source), self.assertRaises(EvalError):
                evaluate(parse(source), record)


class CompiledFilterTests(unittest.TestCase):
    def test_compile_and_match(self) -> None:
        source = " score >= 5 "
        compiled = compile_filter(source)
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, source)
        self.assertEqual(compiled.ast, parse(source))
        self.assertTrue(compiled.matches({"score": 5}))
        self.assertFalse(compiled.matches({}))
        with self.assertRaises(FrozenInstanceError):
            setattr(compiled, "source", "")

    def test_filter_records_accepts_iterator_and_preserves_order_and_identity(self) -> None:
        first = {"score": 6}
        second = UserDict({"score": 5})
        compiled = compile_filter("score >= 5")

        result = compiled.filter_records(iter([first, {"score": 4}, second, first]))
        self.assertEqual(result, [first, second, first])
        self.assertIs(result[0], first)
        self.assertIs(result[1], second)
        self.assertEqual(compiled.filter_records(iter(())), [])

    def test_errors_propagate(self) -> None:
        with self.assertRaises(ParseError):
            compile_filter("score >=")

        compiled = compile_filter("score >= 5")
        with self.assertRaises(EvalError):
            compiled.filter_records([{"score": "5"}])
