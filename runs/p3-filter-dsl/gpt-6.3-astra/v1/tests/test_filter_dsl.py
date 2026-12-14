import unittest
from collections import UserDict
from dataclasses import FrozenInstanceError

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
    def test_preserve_identifiers_and_character_positions(self) -> None:
        self.assertEqual(
            tokenize(" \t_A0\r\n.andy == '好' "),
            [
                Token(TokenType.IDENT, "_A0", 2),
                Token(TokenType.DOT, ".", 7),
                Token(TokenType.IDENT, "andy", 8),
                Token(TokenType.EQ, "==", 13),
                Token(TokenType.STRING, "好", 16),
                Token(TokenType.EOF, "", 20),
            ],
        )
        self.assertEqual(tokenize(""), [Token(TokenType.EOF, "", 0)])

    def test_recognize_keywords_and_normalize_literals(self) -> None:
        tokens = tokenize("aNd oR NoT iN conTAIns TrUe FALSE NuLl")
        self.assertEqual(
            [token.type for token in tokens],
            [
                TokenType.AND, TokenType.OR, TokenType.NOT, TokenType.IN,
                TokenType.CONTAINS, TokenType.BOOL, TokenType.BOOL,
                TokenType.NULL, TokenType.EOF,
            ],
        )
        self.assertEqual([token.value for token in tokens[-4:-1]], ["true", "false", "null"])

    def test_split_adjacent_symbols(self) -> None:
        tokens = tokenize("()[],.==!=<=>=<>")
        self.assertEqual(
            [token.type for token in tokens],
            [
                TokenType.LPAREN, TokenType.RPAREN, TokenType.LBRACKET,
                TokenType.RBRACKET, TokenType.COMMA, TokenType.DOT,
                TokenType.EQ, TokenType.NEQ, TokenType.LTE, TokenType.GTE,
                TokenType.LT, TokenType.GT, TokenType.EOF,
            ],
        )

    def test_decode_escapes_in_both_quote_styles(self) -> None:
        for quote in ("'", '"'):
            source = quote + r"""\\\"\'\n\t""" + quote
            with self.subTest(source=source):
                self.assertEqual(tokenize(source)[0], Token(TokenType.STRING, "\\\"'\n\t", 0))

    def test_keep_number_spelling(self) -> None:
        for number in ("0", "42", "-7", "3.14", "-0.50"):
            with self.subTest(number=number):
                self.assertEqual(tokenize(number)[0], Token(TokenType.NUMBER, number, 0))

    def test_report_invalid_character_offsets(self) -> None:
        for source, offset in [
            ('x == "abc', 5), (r"x == 'a\q'", 7), ("x = 1", 2),
            ("x !", 2), (" -", 1), ("3.", 1), ("x @", 2), ("aé", 1),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(LexError) as caught:
                    tokenize(source)

                self.assertIsInstance(caught.exception, FilterError)
                self.assertTrue(caught.exception.message)
                self.assertEqual(caught.exception.position, offset)


class ParserTests(unittest.TestCase):
    a = ComparisonExpr(FieldRef(("a",)), "==", Literal(1))
    b = ComparisonExpr(FieldRef(("b",)), "==", Literal(2))
    c = ComparisonExpr(FieldRef(("c",)), "==", Literal(3))

    def test_bind_not_then_and_then_or(self) -> None:
        self.assertEqual(
            parse("a==1 or nOt NOT b==2 and c==3"),
            BinaryExpr(
                "OR", self.a,
                BinaryExpr("AND", UnaryExpr("NOT", UnaryExpr("NOT", self.b)), self.c),
            ),
        )

    def test_associate_left(self) -> None:
        for op in ("AND", "OR"):
            with self.subTest(op=op):
                self.assertEqual(
                    parse(f"a==1 {op} b==2 {op} c==3"),
                    BinaryExpr(op, BinaryExpr(op, self.a, self.b), self.c),
                )

    def test_group_nested_expressions(self) -> None:
        self.assertEqual(
            parse("NOT ((a==1 OR b==2) AND c==3)"),
            UnaryExpr("NOT", BinaryExpr("AND", BinaryExpr("OR", self.a, self.b), self.c)),
        )

    def test_parse_paths_and_lists(self) -> None:
        field = FieldRef(("a", "_b", "c2"))
        self.assertEqual(parse("a._b.c2 IN []"), ComparisonExpr(field, "in", ListLiteral(())))
        self.assertEqual(
            parse("a._b.c2 iN ['hi', -1, 3.5, FALSE, NULL]"),
            ComparisonExpr(
                field, "in",
                ListLiteral((Literal("hi"), Literal(-1), Literal(3.5), Literal(False), Literal(None))),
            ),
        )
        self.assertEqual(
            parse("a._b.c2 CONTAINS 'hi'"), ComparisonExpr(field, "contains", Literal("hi"))
        )

    def test_preserve_literal_types(self) -> None:
        for text, kind in [("1", int), ("1.0", float), ("true", bool), ("'1'", str)]:
            with self.subTest(text=text):
                expr = parse(f"a == {text}")
                self.assertIsInstance(expr, ComparisonExpr)
                self.assertIsInstance(expr.value, Literal)
                self.assertIs(type(expr.value.value), kind)

    def test_report_offending_token_or_eof(self) -> None:
        for source, offset in [
            ("", 0), ("   ", 3), ("x", 1), ("x == ", 5), ("x == [1]", 5),
            ("x in 1", 5), ("x contains []", 11), ("x in [1,]", 8),
            ("x in [1", 7), ("(x == 1", 7), ("x == 1 y", 7),
            ("a..b == 1", 2), ("x in [[1]]", 6), ("x == 1 AND", 10),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as caught:
                    parse(source)

                self.assertIsInstance(caught.exception, FilterError)
                self.assertTrue(caught.exception.message)
                self.assertEqual(caught.exception.position, offset)


class EvaluatorTests(unittest.TestCase):
    def test_traverse_mappings_and_distinguish_null_from_missing(self) -> None:
        is_null = parse("a.b == null")
        not_null = parse("a.b != null")
        present = UserDict({"a": UserDict({"b": None})})
        self.assertTrue(evaluate(is_null, present))
        self.assertFalse(evaluate(not_null, present))

        for record in ({}, {"a": {}}, {"a": None}, {"a": [1]}, {"a.b": None}):
            with self.subTest(record=record):
                self.assertFalse(evaluate(is_null, record))
                self.assertTrue(evaluate(not_null, record))
                for comparison in ("< 1", "<= 1", "> 1", ">= 1", "in [null]", "contains 'b'"):
                    self.assertFalse(evaluate(parse(f"a.b {comparison}"), record))

    def test_apply_strict_equality_across_operators(self) -> None:
        for value, literal, expected in [
            (True, "1", False), (False, "0", False), (True, "1.0", False),
            (0.0, "false", False), (1, "true", False), (1, "1.0", True),
            ("1", "1", False), (True, "true", True), (None, "null", True),
        ]:
            with self.subTest(value=value, literal=literal):
                record = {"x": value}
                self.assertIs(evaluate(parse(f"x == {literal}"), record), expected)
                self.assertIs(evaluate(parse(f"x != {literal}"), record), not expected)
                self.assertIs(evaluate(parse(f"x in ['other', {literal}]"), record), expected)
                self.assertFalse(evaluate(parse("x in []"), record))

                for items in ([99, value], (99, value)):
                    self.assertIs(evaluate(parse(f"x contains {literal}"), {"x": items}), expected)

    def test_order_numbers_and_strings(self) -> None:
        for value, literal, results in [
            (1, "1.5", (True, True, False, False)),
            (1.0, "1", (False, True, False, True)),
            ("b", "'a'", (False, False, True, True)),
            ("a", "'a'", (False, True, False, True)),
        ]:
            for op, expected in zip(("<", "<=", ">", ">="), results):
                with self.subTest(value=value, op=op, literal=literal):
                    self.assertIs(evaluate(parse(f"x {op} {literal}"), {"x": value}), expected)

    def test_match_substrings(self) -> None:
        expr = parse("x contains 'cat'")
        self.assertTrue(evaluate(expr, {"x": "concatenate"}))
        self.assertFalse(evaluate(expr, {"x": "Cat"}))

    def test_reject_invalid_types(self) -> None:
        for value, comparison in [
            (True, "< 2"), (1, ">= false"), (None, "> 1"), (1, "<= null"),
            ("2", "< 3"), (1, "> '2'"), ([], "< 1"), ({}, "> 1"),
            ("123", "contains 1"), (1, "contains 1"), (False, "contains false"),
            (None, "contains null"), ({}, "contains 'a'"),
        ]:
            with self.subTest(value=value, comparison=comparison):
                with self.assertRaises(EvalError) as caught:
                    evaluate(parse(f"x {comparison}"), {"x": value})

                self.assertIsInstance(caught.exception, FilterError)
                self.assertTrue(caught.exception.message)

    def test_short_circuit_only_when_left_decides_result(self) -> None:
        record = {"x": True}
        self.assertFalse(evaluate(parse("NOT x == true AND x < 1"), record))
        self.assertTrue(evaluate(parse("x == true OR x < 1"), record))

        for source in ("x == true AND x < 1", "x == false OR x < 1"):
            with self.subTest(source=source), self.assertRaises(EvalError):
                evaluate(parse(source), record)


class CompiledFilterTests(unittest.TestCase):
    def test_match_and_filter_iterators_in_order(self) -> None:
        source = " age >= 18 AND country in ['UK', 'US'] "
        compiled = compile_filter(source)
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, source)
        self.assertEqual(compiled.ast, parse(source))

        first = {"age": 22, "country": "US"}
        second = {"age": 17, "country": "UK"}
        third = {"age": 18, "country": "UK"}
        self.assertTrue(compiled.matches(first))
        self.assertFalse(compiled.matches(second))
        self.assertEqual(compiled.filter_records(iter([first, second, third])), [first, third])

    def test_freeze_filter_and_syntax_tree(self) -> None:
        compiled = compile_filter("x == 1")
        with self.assertRaises(FrozenInstanceError):
            compiled.source = "x == 2"
        with self.assertRaises(FrozenInstanceError):
            compiled.ast.operator = "!="

    def test_raise_syntax_errors_at_compile_time(self) -> None:
        with self.assertRaises(ParseError):
            compile_filter("x ==")
        with self.assertRaises(LexError):
            compile_filter("x = 1")
