import unittest
from collections import UserDict
from dataclasses import FrozenInstanceError
from types import MappingProxyType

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


class TestLexer(unittest.TestCase):
    def test_tokens_and_positions(self) -> None:
        cases = [
            ("_field9", TokenType.IDENT, "_field9"),
            (".", TokenType.DOT, "."),
            ("(", TokenType.LPAREN, "("),
            (")", TokenType.RPAREN, ")"),
            ("[", TokenType.LBRACKET, "["),
            ("]", TokenType.RBRACKET, "]"),
            (",", TokenType.COMMA, ","),
            ("==", TokenType.EQ, "=="),
            ("!=", TokenType.NEQ, "!="),
            ("<", TokenType.LT, "<"),
            ("<=", TokenType.LTE, "<="),
            (">", TokenType.GT, ">"),
            (">=", TokenType.GTE, ">="),
            ("aNd", TokenType.AND, "aNd"),
            ("oR", TokenType.OR, "oR"),
            ("NoT", TokenType.NOT, "NoT"),
            ("iN", TokenType.IN, "iN"),
            ("cOnTaInS", TokenType.CONTAINS, "cOnTaInS"),
            ("TrUe", TokenType.BOOL, "true"),
            ("fAlSe", TokenType.BOOL, "false"),
            ("NuLl", TokenType.NULL, "null"),
            ("and_more", TokenType.IDENT, "and_more"),
        ]
        source = ""
        expected = []
        for spelling, kind, value in cases:
            expected.append(Token(kind, value, len(source)))
            source += spelling + " \n\t\r"
        expected.append(Token(TokenType.EOF, "", len(source)))

        self.assertEqual(tokenize(source), expected)
        self.assertEqual(tokenize(""), [Token(TokenType.EOF, "", 0)])

    def test_strings_and_numbers(self) -> None:
        for quote in ('"', "'"):
            with self.subTest(quote=quote):
                source = " " + quote + r"é\\\"\'\n\t" + quote
                self.assertEqual(
                    tokenize(source),
                    [Token(TokenType.STRING, "é\\\"'\n\t", 1), Token(TokenType.EOF, "", len(source))],
                )

        values = ["0", "42", "-7", "3.14", "-0.5"]
        self.assertEqual(
            [(token.type, token.value) for token in tokenize(" ".join(values))[:-1]],
            [(TokenType.NUMBER, value) for value in values],
        )

    def test_lexical_errors(self) -> None:
        cases = [
            ('x == "text', 5),
            ("x == 'text\\", 5),
            (r'x == "é\q"', 7),
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == -a", 5),
            ("x == 3.", 6),
            ("x == @", 5),
            ("café == 1", 3),
            ("x == ٢", 5),
        ]
        for source, position in cases:
            with self.subTest(source=source):
                with self.assertRaises(LexError) as caught:
                    tokenize(source)

                self.assertEqual(caught.exception.position, position)
                self.assertIsInstance(caught.exception, FilterError)


class TestParser(unittest.TestCase):
    a = ComparisonExpr(FieldRef(("a",)), "==", Literal(1))
    b = ComparisonExpr(FieldRef(("b",)), "==", Literal(2))
    c = ComparisonExpr(FieldRef(("c",)), "==", Literal(3))

    def test_precedence(self) -> None:
        self.assertEqual(
            parse("not a==1 or b==2 and c==3"),
            BinaryExpr("OR", UnaryExpr("NOT", self.a), BinaryExpr("AND", self.b, self.c)),
        )

    def test_left_associativity(self) -> None:
        for op in ("AND", "OR"):
            with self.subTest(op=op):
                self.assertEqual(
                    parse(f"a==1 {op} b==2 {op} c==3"),
                    BinaryExpr(op, BinaryExpr(op, self.a, self.b), self.c),
                )

    def test_nested_parentheses_and_chained_not(self) -> None:
        self.assertEqual(
            parse("NOT nOt ((a==1 OR b==2) AND c==3)"),
            UnaryExpr(
                "NOT",
                UnaryExpr("NOT", BinaryExpr("AND", BinaryExpr("OR", self.a, self.b), self.c)),
            ),
        )

    def test_fields_and_rhs_types(self) -> None:
        path = FieldRef(("User", "Profile", "_name2"))
        items = (Literal("a"), Literal(-3), Literal(-0.5), Literal(True), Literal(False), Literal(None))

        self.assertEqual(
            parse("User.Profile._name2 In ['a', -3, -0.5, TrUe, FALSE, NULL]"),
            ComparisonExpr(path, "in", ListLiteral(items)),
        )
        self.assertEqual(
            parse("User.Profile._name2 IN []"),
            ComparisonExpr(path, "in", ListLiteral(())),
        )
        self.assertEqual(
            parse("User.Profile._name2 CoNtAiNs 'a'"),
            ComparisonExpr(path, "contains", Literal("a")),
        )

    def test_number_types(self) -> None:
        for source, expected in [("0", 0), ("-7", -7), ("3.0", 3.0), ("-0.5", -0.5)]:
            with self.subTest(source=source):
                expr = parse(f"x == {source}")
                assert isinstance(expr, ComparisonExpr) and isinstance(expr.value, Literal)
                self.assertIs(type(expr.value.value), type(expected))
                self.assertEqual(expr.value.value, expected)

        self.assertTrue(evaluate(parse("x == " + "1" + "0" * 4500), {"x": 10**4500}))

    def test_syntax_errors(self) -> None:
        cases = [
            ("", 0),
            (" \n", 2),
            ("x ==", 4),
            ("x == [1]", 5),
            ("x in 1", 5),
            ("x contains ['a']", 11),
            ("x in [1,]", 8),
            ("(x == 1", 7),
            ("x in [1", 7),
            ("x == 1 y == 2", 7),
            ("x. == 1", 3),
            ("x true", 2),
            ("x in [[1]]", 6),
        ]
        for source, position in cases:
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as caught:
                    parse(source)

                self.assertEqual(caught.exception.position, position)
                self.assertIsInstance(caught.exception, FilterError)

    def test_ast_is_frozen(self) -> None:
        with self.assertRaises(FrozenInstanceError):
            setattr(self.a, "operator", "!=")


class TestEvaluation(unittest.TestCase):
    def test_mapping_traversal(self) -> None:
        record = UserDict({"a": MappingProxyType({"b": {"c": 3}})})
        self.assertTrue(evaluate(parse("a.b.c == 3"), record))
        self.assertFalse(evaluate(parse("a.b.c.d == null"), record))

    def test_missing_and_null(self) -> None:
        cases = [
            ("x == null", False, True),
            ("x != null", True, False),
            ("x == 1", False, False),
            ("x != 1", True, True),
            ("x in [null]", False, True),
            ("x in []", False, False),
            ("x < 1", False, None),
            ("x contains 'a'", False, None),
        ]
        for source, missing, present in cases:
            with self.subTest(source=source):
                expr = parse(source)
                self.assertIs(evaluate(expr, {}), missing)
                if present is None:
                    with self.assertRaises(EvalError):
                        evaluate(expr, {"x": None})
                else:
                    self.assertIs(evaluate(expr, {"x": None}), present)

    def test_strict_equality_and_membership(self) -> None:
        cases = [
            ("x == 1", True, False),
            ("x != 1", True, True),
            ("x != 0", False, True),
            ("x == 1.0", True, False),
            ("x == 1.0", 1, True),
            ("x == true", 1.0, False),
            ("x == false", False, True),
            ("x == '1'", 1, False),
            ("x in [0, 1.0]", False, False),
            ("x in [true, false]", 0, False),
            ("x in [0, 1.0]", 1, True),
            ("x in [null, 'foo', true]", True, True),
            ("x in []", 1, False),
        ]
        for source, value, expected in cases:
            with self.subTest(source=source, value=value):
                self.assertIs(evaluate(parse(source), {"x": value}), expected)

    def test_ordering(self) -> None:
        cases = [
            ("x < 3", 2.5, True),
            ("x <= -1.0", -1, True),
            ("x > 1.5", 2, True),
            ("x >= 2", 1.5, False),
            ("x < 'b'", "a", True),
            ("x <= 'a'", "b", False),
            ("x > 'a'", "ab", True),
            ("x >= 'a'", "a", True),
        ]
        for source, value, expected in cases:
            with self.subTest(source=source, value=value):
                self.assertIs(evaluate(parse(source), {"x": value}), expected)

    def test_invalid_ordering(self) -> None:
        cases = [("x < 2", value) for value in (True, None, "1", [1], {"a": 1})]
        cases.extend([("x >= true", 1), ("x > null", "a"), ("x <= 1", "a")])
        for source, value in cases:
            with self.subTest(source=source, value=value), self.assertRaises(EvalError):
                evaluate(parse(source), {"x": value})

    def test_containment(self) -> None:
        cases = [
            ("x contains 'ab'", "zabc", True),
            ("x contains 'ab'", "zba", False),
            ("x contains ''", "", True),
            ("x contains 1", [True], False),
            ("x contains false", [0], False),
            ("x contains 1", (False, 1.0), True),
            ("x contains null", [None], True),
            ("x contains null", [], False),
        ]
        for source, value, expected in cases:
            with self.subTest(source=source, value=value):
                self.assertIs(evaluate(parse(source), {"x": value}), expected)

    def test_invalid_containment(self) -> None:
        cases = [("x contains 'a'", value) for value in (1, True, None, {"a": 1})]
        cases.append(("x contains 1", "text"))
        for source, value in cases:
            with self.subTest(source=source, value=value), self.assertRaises(EvalError):
                evaluate(parse(source), {"x": value})

    def test_short_circuiting_and_not(self) -> None:
        record = {"x": 1, "bad": None}
        self.assertFalse(evaluate(parse("x == 2 AND bad < 0"), record))
        self.assertTrue(evaluate(parse("x == 1 OR bad < 0"), record))
        self.assertTrue(evaluate(parse("NOT (x == 2 AND bad < 0)"), record))
        self.assertFalse(evaluate(parse("NOT NOT x == 2"), record))

        for source in ("x == 1 AND bad < 0", "x == 2 OR bad < 0"):
            with self.subTest(source=source), self.assertRaises(EvalError):
                evaluate(parse(source), record)


class TestCompiledFilter(unittest.TestCase):
    def test_compilation_and_reuse(self) -> None:
        source = " price >= 2 "
        compiled = compile_filter(source)
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, source)
        self.assertEqual(compiled.ast, parse(source))

        first = {"price": 2}
        second = {"price": 1}
        third = {"price": 3}
        self.assertTrue(compiled.matches(first))
        self.assertFalse(compiled.matches(second))

        selected = compiled.filter_records(record for record in (first, second, third, first))
        self.assertEqual(selected, [first, third, first])
        self.assertIs(selected[0], first)
        self.assertIs(selected[1], third)

    def test_compilation_propagates_parse_error(self) -> None:
        with self.assertRaises(ParseError):
            compile_filter("price in true")
