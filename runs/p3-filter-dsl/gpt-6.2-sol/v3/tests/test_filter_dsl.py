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
    def test_token_types_values_and_positions(self) -> None:
        parts = [
            (TokenType.IDENT, "_User2", "_User2"),
            (TokenType.IDENT, "android", "android"),
            (TokenType.STRING, '"value"', "value"),
            (TokenType.NUMBER, "0", "0"),
            (TokenType.NUMBER, "42", "42"),
            (TokenType.NUMBER, "-7", "-7"),
            (TokenType.NUMBER, "3.14", "3.14"),
            (TokenType.NUMBER, "-0.5", "-0.5"),
            (TokenType.BOOL, "TrUe", "true"),
            (TokenType.BOOL, "FaLsE", "false"),
            (TokenType.NULL, "NuLl", "null"),
            (TokenType.LPAREN, "(", "("),
            (TokenType.RPAREN, ")", ")"),
            (TokenType.LBRACKET, "[", "["),
            (TokenType.RBRACKET, "]", "]"),
            (TokenType.COMMA, ",", ","),
            (TokenType.DOT, ".", "."),
            (TokenType.EQ, "==", "=="),
            (TokenType.NEQ, "!=", "!="),
            (TokenType.LT, "<", "<"),
            (TokenType.LTE, "<=", "<="),
            (TokenType.GT, ">", ">"),
            (TokenType.GTE, ">=", ">="),
            (TokenType.AND, "aNd", "aNd"),
            (TokenType.OR, "oR", "oR"),
            (TokenType.NOT, "nOt", "nOt"),
            (TokenType.IN, "iN", "iN"),
            (TokenType.CONTAINS, "cOnTaInS", "cOnTaInS"),
        ]
        separator = " \t\r\n"
        source = separator.join(raw for _, raw, _ in parts)
        expected = []
        position = 0
        for token_type, raw, value in parts:
            expected.append(Token(token_type, value, position))
            position += len(raw) + len(separator)
        expected.append(Token(TokenType.EOF, "", len(source)))

        self.assertEqual(tokenize(source), expected)
        self.assertEqual(tokenize(""), [Token(TokenType.EOF, "", 0)])

    def test_string_escapes_in_both_quote_styles(self) -> None:
        for source in (r'''"\\\"\'\n\t"''', r"""'\\\"\'\n\t'"""):
            with self.subTest(source=source):
                self.assertEqual(
                    tokenize(source)[0],
                    Token(TokenType.STRING, "\\\"'\n\t", 0),
                )

    def test_lex_errors_report_character_offsets(self) -> None:
        for source, position in [
            ('x == "open', 5),
            ("x == 'open\\", 5),
            (r"x == 'abc\q'", 9),
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == 3.", 6),
            ("x == @", 5),
            ('x == "☃" @', 9),
            ("é == 1", 0),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(LexError) as raised:
                    tokenize(source)
                self.assertEqual(raised.exception.position, position)
                self.assertIsInstance(raised.exception, FilterError)
                self.assertTrue(raised.exception.message)


class ParserTests(unittest.TestCase):
    def test_precedence_and_chained_not(self) -> None:
        a = ComparisonExpr(FieldRef(("a",)), "==", Literal(1))
        b = ComparisonExpr(FieldRef(("b",)), "==", Literal(2))
        c = ComparisonExpr(FieldRef(("c",)), "==", Literal(3))
        self.assertEqual(
            parse("a == 1 oR nOt NOT b == 2 aNd c == 3"),
            BinaryExpr("OR", a, BinaryExpr("AND", UnaryExpr("NOT", UnaryExpr("NOT", b)), c)),
        )

    def test_left_associativity(self) -> None:
        for operator in ("AND", "OR"):
            with self.subTest(operator=operator):
                a, b, c = (parse(f"{field} == 1") for field in ("a", "b", "c"))
                self.assertEqual(
                    parse(f"a == 1 {operator} b == 1 {operator} c == 1"),
                    BinaryExpr(operator, BinaryExpr(operator, a, b), c),
                )

    def test_nested_parentheses_and_dotted_fields(self) -> None:
        a = ComparisonExpr(FieldRef(("user", "Home", "_city")), "contains", Literal("A"))
        b = ComparisonExpr(FieldRef(("x",)), ">=", Literal(-2.5))
        c = ComparisonExpr(FieldRef(("y",)), "!=", Literal(None))
        self.assertEqual(
            parse("((user.Home._city CoNtAiNs 'A' OR (x >= -2.5))) AND y != NULL"),
            BinaryExpr("AND", BinaryExpr("OR", a, b), c),
        )

    def test_list_literals_preserve_scalar_types(self) -> None:
        field = FieldRef(("x",))
        self.assertEqual(parse("x IN []"), ComparisonExpr(field, "in", ListLiteral(())))
        expr = parse("x iN [-1, 1.0, true, false, null, 'word']")
        self.assertIsInstance(expr, ComparisonExpr)
        self.assertEqual(expr.operator, "in")
        self.assertEqual(expr.field, field)
        self.assertIsInstance(expr.value, ListLiteral)
        self.assertEqual(
            [(item.value, type(item.value)) for item in expr.value.items],
            [(-1, int), (1.0, float), (True, bool), (False, bool), (None, type(None)), ("word", str)],
        )

    def test_ast_is_immutable(self) -> None:
        expr = parse("x in [1]")
        with self.assertRaises(FrozenInstanceError):
            setattr(expr, "operator", "==")

    def test_parse_errors_report_offending_token_offsets(self) -> None:
        for source, position in [
            ("", 0),
            ("  ", 2),
            ("x ==", 4),
            ("x == [1]", 5),
            ("x contains []", 11),
            ("x in 1", 5),
            ("x in [1,]", 8),
            ("x in [1 2]", 8),
            ("x in [1", 7),
            ("(x == 1", 7),
            ("x == 1)", 6),
            ("x == 1 y == 2", 7),
            ("x. == 1", 3),
            ("x AND y", 2),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as raised:
                    parse(source)
                self.assertEqual(raised.exception.position, position)
                self.assertIsInstance(raised.exception, FilterError)
                self.assertTrue(raised.exception.message)


class EvaluatorTests(unittest.TestCase):
    def test_nested_mapping_lookup(self) -> None:
        record = UserDict({"user": UserDict({"score": 8})})
        self.assertTrue(evaluate(parse("user.score == 8"), record))
        self.assertFalse(evaluate(parse("user.Score == 8"), record))
        self.assertFalse(evaluate(parse("user.score.extra == null"), record))

    def test_missing_field_and_present_null(self) -> None:
        for source, expected in [
            ("x == null", False),
            ("x != null", True),
            ("x == 1", False),
            ("x != 1", True),
            ("x < null", False),
            ("x in [null]", False),
            ("x contains null", False),
        ]:
            with self.subTest(source=source):
                self.assertIs(evaluate(parse(source), {}), expected)

        self.assertTrue(evaluate(parse("x == null"), {"x": None}))
        self.assertFalse(evaluate(parse("x != null"), {"x": None}))

    def test_strict_equality(self) -> None:
        for left, literal, equal in [
            (True, "1", False),
            (False, "0", False),
            (True, "1.0", False),
            (1.0, "true", False),
            (1, "true", False),
            (1, "1.0", True),
            (True, "true", True),
            ("1", "1", False),
        ]:
            with self.subTest(left=left, literal=literal):
                record = {"x": left}
                self.assertIs(evaluate(parse(f"x == {literal}"), record), equal)
                self.assertIs(evaluate(parse(f"x != {literal}"), record), not equal)

    def test_ordering(self) -> None:
        for left, operator, literal, expected in [
            (-3, "<", "-2.0", True),
            (2, "<=", "2.0", True),
            (2, ">", "2.0", False),
            (2.0, ">=", "2", True),
            ("alpha", "<", "'beta'", True),
            ("beta", ">", "'alpha'", True),
            ("alpha", ">=", "'beta'", False),
        ]:
            with self.subTest(left=left, operator=operator, literal=literal):
                self.assertIs(evaluate(parse(f"x {operator} {literal}"), {"x": left}), expected)

    def test_invalid_ordering(self) -> None:
        for left, literal in [(True, "1"), (1, "false"), (None, "null"), (1, "'1'"), ([], "1"), ({}, "1")]:
            with self.subTest(left=left, literal=literal):
                with self.assertRaises(EvalError) as raised:
                    evaluate(parse(f"x <= {literal}"), {"x": left})
                self.assertIsInstance(raised.exception, FilterError)
                self.assertTrue(raised.exception.message)

    def test_membership(self) -> None:
        for left, items, expected in [
            (True, "[1, 1.0]", False),
            (0, "[false]", False),
            (True, "[1, true]", True),
            (1, "[1.0, 'other']", True),
            (None, "[null]", True),
            ("hit", "['miss', 'hit']", True),
            (1, "[]", False),
        ]:
            with self.subTest(left=left, items=items):
                self.assertIs(evaluate(parse(f"x in {items}"), {"x": left}), expected)

    def test_containment(self) -> None:
        for left, literal, expected in [
            ("alpha beta", "'ha be'", True),
            ("alpha", "'ALPHA'", False),
            ("", "''", True),
            ([True, False], "1", False),
            ([True, 1.0], "1", True),
            ((0,), "false", False),
            ((1, "hit"), "'hit'", True),
            ([None], "null", True),
            ([], "null", False),
        ]:
            with self.subTest(left=left, literal=literal):
                self.assertIs(evaluate(parse(f"x contains {literal}"), {"x": left}), expected)

    def test_invalid_containment(self) -> None:
        for left, literal in [("text", "1"), ("text", "null"), (1, "'text'"), (True, "true"), (None, "null"), ({}, "'x'")]:
            with self.subTest(left=left, literal=literal):
                with self.assertRaises(EvalError):
                    evaluate(parse(f"x contains {literal}"), {"x": left})

    def test_boolean_short_circuit_skips_errors(self) -> None:
        record = {"x": 1, "bad": None}
        self.assertFalse(evaluate(parse("x == 0 AND bad < 1"), record))
        self.assertTrue(evaluate(parse("x == 1 OR bad < 1"), record))
        with self.assertRaises(EvalError):
            evaluate(parse("x == 1 AND bad < 1"), record)
        with self.assertRaises(EvalError):
            evaluate(parse("x == 0 OR bad < 1"), record)
        self.assertTrue(evaluate(parse("NOT (x == 0 OR NOT x == 1)"), record))


class CompiledFilterTests(unittest.TestCase):
    def test_compilation_and_matching(self) -> None:
        source = "active == true AND user.score >= 2"
        compiled = compile_filter(source)
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, source)
        self.assertEqual(compiled.ast, parse(source))
        self.assertTrue(compiled.matches({"active": True, "user": {"score": 2}}))
        self.assertFalse(compiled.matches({"active": 1, "user": {"score": 2}}))

    def test_filter_records_preserves_order_identity_and_duplicates(self) -> None:
        first = {"x": 2}
        second = {"x": 3}
        records = iter((first, {"x": 1}, second, first))
        matches = compile_filter("x > 1").filter_records(records)

        self.assertEqual(matches, [first, second, first])
        self.assertIs(matches[0], first)
        self.assertIs(matches[1], second)
        self.assertIs(matches[2], first)
        self.assertEqual(compile_filter("x > 1").filter_records(iter(())), [])

    def test_compile_propagates_syntax_errors(self) -> None:
        with self.assertRaises(ParseError):
            compile_filter("x in")


if __name__ == "__main__":
    unittest.main()
