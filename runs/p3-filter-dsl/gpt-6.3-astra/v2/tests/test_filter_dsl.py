import unittest
from collections import UserDict
from dataclasses import FrozenInstanceError

from filter_dsl import (
    BinaryExpr, ComparisonExpr, CompiledFilter, EvalError, FieldRef, FilterError,
    LexError, ListLiteral, Literal, ParseError, Token, TokenType, UnaryExpr,
    compile_filter, evaluate, parse, tokenize,
)


class LexerTests(unittest.TestCase):
    def test_symbols_identifiers_and_offsets(self) -> None:
        source = " \t\n\r_Foo2.inbox(==!=<<=>>=,[]) "
        expected = [
            Token(TokenType.IDENT, "_Foo2", 4),
            Token(TokenType.DOT, ".", 9),
            Token(TokenType.IDENT, "inbox", 10),
            Token(TokenType.LPAREN, "(", 15),
            Token(TokenType.EQ, "==", 16),
            Token(TokenType.NEQ, "!=", 18),
            Token(TokenType.LT, "<", 20),
            Token(TokenType.LTE, "<=", 21),
            Token(TokenType.GT, ">", 23),
            Token(TokenType.GTE, ">=", 24),
            Token(TokenType.COMMA, ",", 26),
            Token(TokenType.LBRACKET, "[", 27),
            Token(TokenType.RBRACKET, "]", 28),
            Token(TokenType.RPAREN, ")", 29),
            Token(TokenType.EOF, "", 31),
        ]
        self.assertEqual(tokenize(source), expected)
        self.assertEqual(tokenize(""), [Token(TokenType.EOF, "", 0)])

    def test_keywords_and_normalized_literals(self) -> None:
        tokens = tokenize("aNd Or nOt In CONtains tRuE FALSE NuLL")
        self.assertEqual([t.type for t in tokens[:5]], [
            TokenType.AND, TokenType.OR, TokenType.NOT, TokenType.IN, TokenType.CONTAINS,
        ])
        self.assertEqual(tokens[5:], [
            Token(TokenType.BOOL, "true", 23),
            Token(TokenType.BOOL, "false", 28),
            Token(TokenType.NULL, "null", 34),
            Token(TokenType.EOF, "", 38),
        ])

    def test_numbers_keep_source_text(self) -> None:
        numbers = ["0", "42", "-7", "3.140", "-0.5"]
        tokens = tokenize(" ".join(numbers))
        self.assertEqual([t.value for t in tokens[:-1]], numbers)
        self.assertTrue(all(t.type is TokenType.NUMBER for t in tokens[:-1]))

    def test_string_escapes_and_quotes(self) -> None:
        for quote in ("'", '"'):
            with self.subTest(quote=quote):
                source = "  " + quote + r"""a\\b\"\'\n\t""" + quote
                self.assertEqual(tokenize(source), [
                    Token(TokenType.STRING, "a\\b\"'\n\t", 2),
                    Token(TokenType.EOF, "", len(source)),
                ])

    def test_lex_error_positions(self) -> None:
        for source, offset in [
            ("  'open", 2), (r'"bad\q"', 4), ("x = 2", 2), ("x !", 2),
            (" -", 1), ("-x", 0), ("3.", 1), ("x @", 2), ("abé", 2), ("\v", 0),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(LexError) as error:
                    tokenize(source)
                self.assertEqual(error.exception.position, offset)
                self.assertIsInstance(error.exception, FilterError)
                self.assertTrue(error.exception.message)


class ParserTests(unittest.TestCase):
    def test_precedence_and_grouping(self) -> None:
        a, b, c = (ComparisonExpr(FieldRef((name,)), "==", Literal(1)) for name in "abc")
        self.assertEqual(
            parse("a==1 or b==1 And nOt c==1"),
            BinaryExpr("OR", a, BinaryExpr("AND", b, UnaryExpr("NOT", c))),
        )
        self.assertEqual(
            parse("NOT NOT ((a==1 OR b==1) AND c==1)"),
            UnaryExpr("NOT", UnaryExpr("NOT", BinaryExpr("AND", BinaryExpr("OR", a, b), c))),
        )
        for op in ("AND", "OR"):
            with self.subTest(op=op):
                self.assertEqual(
                    parse(f"a==1 {op} b==1 {op} c==1"),
                    BinaryExpr(op, BinaryExpr(op, a, b), c),
                )

    def test_field_paths_and_literals(self) -> None:
        field = FieldRef(("profile", "_data", "id2"))
        for op in ("==", "!=", "<", "<=", ">", ">=", "CoNtAiNs"):
            with self.subTest(op=op):
                self.assertEqual(
                    parse(f"profile._data.id2 {op} 'abc'"),
                    ComparisonExpr(field, op.lower(), Literal("abc")),
                )

        for source, values in [
            ("[]", ()),
            ("[-2, 1.0, 'a', true, FALSE, NULL]", (-2, 1.0, "a", True, False, None)),
        ]:
            with self.subTest(source=source):
                expr = parse(f"profile._data.id2 IN {source}")
                self.assertEqual(expr, ComparisonExpr(field, "in", ListLiteral(tuple(map(Literal, values)))))
                for item, value in zip(expr.value.items, values):
                    self.assertIs(type(item.value), type(value))

    def test_syntax_error_positions(self) -> None:
        for source, offset in [
            ("", 0), ("  ", 2), ("x", 1), ("x == ", 5), ("x == [1]", 5),
            ("x in 1", 5), ("x contains []", 11), ("x in [1,]", 8),
            ("x in [1 2]", 8), ("x in [1", 7), ("(x == 1", 7),
            ("x == 1 extra", 7), ("x..y == 0", 2), ("x == y", 5),
            ("x == 1 AND", 10), ("()", 1), ("true == 1", 0),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as error:
                    parse(source)
                self.assertEqual(error.exception.position, offset)
                self.assertIsInstance(error.exception, FilterError)
                self.assertTrue(error.exception.message)


class EvaluatorTests(unittest.TestCase):
    def test_nested_lookup_and_missing_values(self) -> None:
        present = UserDict({"a": UserDict({"b": None})})
        self.assertTrue(evaluate(parse("a.b == null"), present))
        self.assertFalse(evaluate(parse("a.b != null"), present))
        self.assertTrue(evaluate(parse("a.b in [null]"), present))

        for record in ({}, {"a": {}}, {"a": None}, {"a": [{"b": None}]}):
            for condition in ("== null", "!= null", "== 0", "!= 0", "> 1", "in [null]", "contains 1"):
                with self.subTest(record=record, condition=condition):
                    self.assertIs(evaluate(parse(f"a.b {condition}"), record), condition.startswith("!="))

    def test_strict_equality_across_operators(self) -> None:
        for value, literal, equal in [
            (True, "1", False), (True, "1.0", False), (False, "0", False),
            (1, "true", False), (0.0, "false", False), ("1", "1", False),
            (1, "1.0", True), (False, "false", True), (None, "null", True),
        ]:
            with self.subTest(value=value, literal=literal):
                record = {"x": value}
                self.assertIs(evaluate(parse(f"x == {literal}"), record), equal)
                self.assertIs(evaluate(parse(f"x != {literal}"), record), not equal)
                self.assertIs(evaluate(parse(f"x in ['other', {literal}]"), record), equal)
                for sequence in ([value], ("other", value)):
                    self.assertIs(evaluate(parse(f"x contains {literal}"), {"x": sequence}), equal)

    def test_membership_and_substrings(self) -> None:
        record = {"x": "Hello"}
        for condition, result in [
            ("in []", False), ("in ['Hello', 2]", True), ("contains 'ell'", True),
            ("contains 'hello'", False), ("contains ''", True),
        ]:
            with self.subTest(condition=condition):
                self.assertIs(evaluate(parse(f"x {condition}"), record), result)

    def test_ordering(self) -> None:
        for value, rhs, expected in [
            (2, "2.0", (False, True, False, True)),
            (-0.5, "0", (True, True, False, False)),
            ("b", "'a'", (False, False, True, True)),
        ]:
            for op, result in zip(("<", "<=", ">", ">="), expected):
                with self.subTest(value=value, op=op):
                    self.assertIs(evaluate(parse(f"x {op} {rhs}"), {"x": value}), result)

    def test_invalid_types(self) -> None:
        for value, condition in [
            (True, "< 2"), (1, ">= false"), (None, "> 0"), (0, "<= null"),
            ("1", "< 2"), (1, "> '2'"), ([], "< 1"), ({}, ">= 0"),
            ("abc", "contains 1"), (False, "contains false"), (1, "contains 1"),
            (None, "contains null"), ({"a": 1}, "contains 'a'"),
        ]:
            with self.subTest(value=value, condition=condition):
                with self.assertRaises(EvalError) as error:
                    evaluate(parse(f"x {condition}"), {"x": value})
                self.assertIsInstance(error.exception, FilterError)
                self.assertTrue(error.exception.message)

    def test_short_circuit_skips_only_unneeded_errors(self) -> None:
        for op, skip in (("AND", False), ("OR", True)):
            with self.subTest(op=op):
                expr = parse(f"NOT x == false {op} x > 1")
                self.assertIs(evaluate(expr, {"x": skip}), skip)
                with self.assertRaises(EvalError):
                    evaluate(expr, {"x": not skip})


class CompiledFilterTests(unittest.TestCase):
    def test_reuse_and_filter_an_iterable_in_order(self) -> None:
        source = "  active == true AND score >= 2 "
        compiled = compile_filter(source)
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, source)
        self.assertEqual(compiled.ast, parse(source))

        records = [{"active": True, "score": 3}, {"active": False}, {"active": True, "score": 2}]
        self.assertEqual([compiled.matches(r) for r in records], [True, False, True])
        matches = compiled.filter_records(iter(records))
        self.assertEqual(matches, [records[0], records[2]])
        self.assertIs(matches[0], records[0])

    def test_tokens_ast_and_filter_are_frozen(self) -> None:
        compiled = compile_filter("NOT x in [1] OR y == 2")
        expr = compiled.ast
        comparison = expr.left.operand
        for obj, attribute in [
            (tokenize("x")[0], "type"), (compiled, "source"), (expr, "left"),
            (expr.left, "operand"), (comparison, "operator"), (comparison.field, "path"),
            (comparison.value, "items"), (comparison.value.items[0], "value"),
        ]:
            with self.subTest(obj=obj), self.assertRaises(FrozenInstanceError):
                setattr(obj, attribute, None)
