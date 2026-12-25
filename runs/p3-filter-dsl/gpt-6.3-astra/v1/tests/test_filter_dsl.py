import unittest
from dataclasses import FrozenInstanceError
from types import MappingProxyType

from filter_dsl import (
    BinaryExpr, ComparisonExpr, CompiledFilter, EvalError, FieldRef, FilterError,
    LexError, ListLiteral, Literal, ParseError, Token, TokenType, UnaryExpr,
    compile_filter, evaluate, parse, tokenize,
)


class LexerTests(unittest.TestCase):
    def test_symbols(self) -> None:
        tokens = tokenize("()[],. == != < <= > >=")
        self.assertEqual([token.type for token in tokens], [
            TokenType.LPAREN, TokenType.RPAREN, TokenType.LBRACKET,
            TokenType.RBRACKET, TokenType.COMMA, TokenType.DOT, TokenType.EQ,
            TokenType.NEQ, TokenType.LT, TokenType.LTE, TokenType.GT,
            TokenType.GTE, TokenType.EOF,
        ])

    def test_keywords_and_identifiers(self) -> None:
        tokens = tokenize("aNd Or NoT iN cOnTaInS TrUe FALSE NuLL _OR2 inBox")
        self.assertEqual([token.type for token in tokens[:5]], [
            TokenType.AND, TokenType.OR, TokenType.NOT, TokenType.IN,
            TokenType.CONTAINS,
        ])
        self.assertEqual(tokens[5:-1], [
            Token(TokenType.BOOL, "true", 23),
            Token(TokenType.BOOL, "false", 28),
            Token(TokenType.NULL, "null", 34),
            Token(TokenType.IDENT, "_OR2", 39),
            Token(TokenType.IDENT, "inBox", 44),
        ])

    def test_escaped_strings_and_offsets(self) -> None:
        for quote in ("'", '"'):
            with self.subTest(quote=quote):
                source = " \t\r\n" + quote + r"""a\\\"\'\n\t""" + quote + " "
                self.assertEqual(tokenize(source), [
                    Token(TokenType.STRING, "a\\\"'\n\t", 4),
                    Token(TokenType.EOF, "", len(source)),
                ])

    def test_numbers(self) -> None:
        self.assertEqual(tokenize("0 42 -7 3.14 -0.5"), [
            Token(TokenType.NUMBER, "0", 0),
            Token(TokenType.NUMBER, "42", 2),
            Token(TokenType.NUMBER, "-7", 5),
            Token(TokenType.NUMBER, "3.14", 8),
            Token(TokenType.NUMBER, "-0.5", 13),
            Token(TokenType.EOF, "", 17),
        ])

    def test_error_offsets(self) -> None:
        for source, offset in [
            ("  'open", 2), (r'"bad\q"', 4), ("x = 1", 2), ("x !", 2),
            (" -", 1), ("3.", 1), ("ab@", 2), ("café", 3),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(LexError) as caught:
                    tokenize(source)
                self.assertIsInstance(caught.exception, FilterError)
                self.assertEqual(caught.exception.position, offset)
                self.assertTrue(caught.exception.message)


class ParserTests(unittest.TestCase):
    def test_precedence(self) -> None:
        first, second, third = map(parse, ("a==1", "b==2", "c==3"))
        self.assertEqual(parse("a==1 or not b==2 and c==3"), BinaryExpr(
            "OR", first, BinaryExpr("AND", UnaryExpr("NOT", second), third)
        ))

    def test_left_associativity(self) -> None:
        first, second, third = map(parse, ("a==1", "b==2", "c==3"))
        for operator in ("AND", "OR"):
            with self.subTest(operator=operator):
                expression = parse(f"a==1 {operator} b==2 {operator} c==3")
                self.assertEqual(expression, BinaryExpr(
                    operator, BinaryExpr(operator, first, second), third
                ))

    def test_groups_and_chained_negation(self) -> None:
        group = BinaryExpr("OR", parse("a==1"), parse("b==2"))
        expected = BinaryExpr("AND", group, parse("c==3"))
        self.assertEqual(parse("not NOT ((a==1 OR b==2) AND c==3)"),
                         UnaryExpr("NOT", UnaryExpr("NOT", expected)))

    def test_paths_and_operator_normalization(self) -> None:
        field = FieldRef(("user", "_tags2"))
        self.assertEqual(parse("user._tags2 CONTAINS 'a'"),
                         ComparisonExpr(field, "contains", Literal("a")))
        self.assertEqual(parse("user._tags2 IN []"),
                         ComparisonExpr(field, "in", ListLiteral(())))

    def test_literal_types(self) -> None:
        expression = parse("x In [-2, 3.0, true, false, null, 'hi']")
        literals = expression.value.items
        expected = (-2, 3.0, True, False, None, "hi")
        self.assertEqual(literals, tuple(map(Literal, expected)))
        self.assertEqual([type(literal.value) for literal in literals],
                         list(map(type, expected)))

    def test_error_offsets(self) -> None:
        for source, offset in [
            ("", 0), (" \n", 2), ("x ==", 4), ("x == [1]", 5), ("x in 1", 5),
            ("x in [1,]", 8), ("(x==1", 5), ("x in [1", 7), ("x==1 y", 5),
            ("x..y == 1", 2), ("x in [[1]]", 6), ("x contains []", 11),
            ("x == y", 5), ("x==1 AND", 8), ("()", 1),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as caught:
                    parse(source)
                self.assertIsInstance(caught.exception, FilterError)
                self.assertEqual(caught.exception.position, offset)
                self.assertTrue(caught.exception.message)


class EvaluationTests(unittest.TestCase):
    def test_nested_mapping(self) -> None:
        expression = parse("user.profile.name == 'Ada'")
        profile = MappingProxyType({"name": "Ada"})
        self.assertTrue(evaluate(expression, {"user": {"profile": profile}}))
        self.assertFalse(evaluate(expression, {"user": {"profile": None}}))

    def test_missing_and_null(self) -> None:
        for source, missing, present in [
            ("x == null", False, True), ("x != null", True, False),
            ("x in [null]", False, True),
        ]:
            with self.subTest(source=source):
                expression = parse(source)
                self.assertIs(evaluate(expression, {}), missing)
                self.assertIs(evaluate(expression, {"x": None}), present)

    def test_missing_skips_type_checks(self) -> None:
        for source in ("x < true", "x contains 1"):
            with self.subTest(source=source):
                self.assertIs(evaluate(parse(source), {}), False)

    def test_strict_equality_and_membership(self) -> None:
        for source, field, expected in [
            ("x == 1", True, False), ("x != 0", False, True),
            ("x == 1.0", True, False), ("x == true", 1, False),
            ("x == 1.0", 1, True), ("x in []", 0, False),
            ("x in [0,1.0]", True, False), ("x in [false,1.0]", 1, True),
            ("x contains 1", [True], False), ("x contains false", (0,), False),
            ("x contains 1", (None, 1.0), True), ("x contains null", [None], True),
            ("x contains 'bc'", "abcd", True), ("x contains 'BC'", "abcd", False),
        ]:
            with self.subTest(source=source, field=field):
                self.assertIs(evaluate(parse(source), {"x": field}), expected)

    def test_ordering(self) -> None:
        for source, field, expected in [
            ("x < 1.5", 1, True), ("x <= 2", 2.0, True),
            ("x > 'ab'", "aa", False), ("x >= 'abc'", "abc", True),
        ]:
            with self.subTest(source=source):
                self.assertIs(evaluate(parse(source), {"x": field}), expected)

    def test_invalid_types(self) -> None:
        for source, field in [
            ("x < 1", True), ("x < false", 0), ("x >= 2", None),
            ("x <= 1", "1"), ("x > 'a'", []), ("x contains 1", "abc"),
            ("x contains null", None), ("x contains 'k'", {"k": 1}),
            ("x contains true", True), ("x contains 3", 3),
        ]:
            with self.subTest(source=source, field=field):
                with self.assertRaises(EvalError) as caught:
                    evaluate(parse(source), {"x": field})
                self.assertIsInstance(caught.exception, FilterError)
                self.assertTrue(caught.exception.message)

    def test_short_circuit(self) -> None:
        for operator, skip_when in [("AND", False), ("OR", True)]:
            with self.subTest(operator=operator):
                expression = parse(f"flag == true {operator} x < 1")
                skipped = {"flag": skip_when, "x": None}
                self.assertIs(evaluate(expression, skipped), skip_when)
                with self.assertRaises(EvalError):
                    evaluate(expression, {"flag": not skip_when, "x": None})


class CompiledFilterTests(unittest.TestCase):
    def test_reuse_on_generator(self) -> None:
        source = " NOT deleted == true "
        compiled = compile_filter(source)
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, source)
        self.assertEqual(compiled.ast, parse(source))
        self.assertFalse(compiled.matches({"deleted": True}))
        self.assertTrue(compiled.matches({}))

        records = [{"deleted": False}, {"deleted": True}, {}]
        matches = compiled.filter_records(iter(records))
        self.assertEqual(matches, [records[0], records[2]])
        self.assertIs(matches[0], records[0])

    def test_immutable_filter_and_ast(self) -> None:
        compiled = compile_filter("x == 1")
        with self.assertRaises(FrozenInstanceError):
            setattr(compiled, "source", "")
        with self.assertRaises(FrozenInstanceError):
            setattr(compiled.ast, "operator", "!=")
