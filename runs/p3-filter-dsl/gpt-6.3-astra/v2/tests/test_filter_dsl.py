import unittest
from dataclasses import FrozenInstanceError
from types import MappingProxyType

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
    def test_identifiers_keywords_and_whitespace(self) -> None:
        source = " \t_A2.andrew\nAnd oR NOT iN Contains TrUe FALSE NuLl\r"
        self.assertEqual(tokenize(source), [
            Token(TokenType.IDENT, "_A2", 2),
            Token(TokenType.DOT, ".", 5),
            Token(TokenType.IDENT, "andrew", 6),
            Token(TokenType.AND, "And", 13),
            Token(TokenType.OR, "oR", 17),
            Token(TokenType.NOT, "NOT", 20),
            Token(TokenType.IN, "iN", 24),
            Token(TokenType.CONTAINS, "Contains", 27),
            Token(TokenType.BOOL, "true", 36),
            Token(TokenType.BOOL, "false", 41),
            Token(TokenType.NULL, "null", 47),
            Token(TokenType.EOF, "", len(source)),
        ])

    def test_punctuation_and_comparisons(self) -> None:
        self.assertEqual(tokenize("()[],==!=<<=>>="), [
            Token(TokenType.LPAREN, "(", 0),
            Token(TokenType.RPAREN, ")", 1),
            Token(TokenType.LBRACKET, "[", 2),
            Token(TokenType.RBRACKET, "]", 3),
            Token(TokenType.COMMA, ",", 4),
            Token(TokenType.EQ, "==", 5),
            Token(TokenType.NEQ, "!=", 7),
            Token(TokenType.LT, "<", 9),
            Token(TokenType.LTE, "<=", 10),
            Token(TokenType.GT, ">", 12),
            Token(TokenType.GTE, ">=", 13),
            Token(TokenType.EOF, "", 15),
        ])

    def test_escaped_strings(self) -> None:
        source = r"""'it\'s' "a\\b\"\n\t" """
        self.assertEqual(tokenize(source), [
            Token(TokenType.STRING, "it's", 0),
            Token(TokenType.STRING, 'a\\b"\n\t', 8),
            Token(TokenType.EOF, "", len(source)),
        ])

    def test_signed_integers_and_decimals(self) -> None:
        self.assertEqual(tokenize("42 -7 3.14 -0.5"), [
            Token(TokenType.NUMBER, "42", 0),
            Token(TokenType.NUMBER, "-7", 3),
            Token(TokenType.NUMBER, "3.14", 6),
            Token(TokenType.NUMBER, "-0.5", 11),
            Token(TokenType.EOF, "", 15),
        ])

    def test_error_positions(self) -> None:
        for source, position in [
            ("x == 'open", 5),
            (r'"a\q"', 2),
            ("x = 2", 2),
            ("x ! 2", 2),
            ("x == -", 5),
            ("3.", 1),
            ("a@", 1),
            ("caf\u00e9", 3),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(LexError) as error:
                    tokenize(source)
                self.assertEqual(error.exception.position, position)


class ParserTests(unittest.TestCase):
    def setUp(self) -> None:
        self.a = ComparisonExpr(FieldRef(("a",)), "==", Literal(1))
        self.b = ComparisonExpr(FieldRef(("b",)), "==", Literal(2))
        self.c = ComparisonExpr(FieldRef(("c",)), "==", Literal(3))

    def test_logical_precedence(self) -> None:
        expr = parse("a == 1 or not b == 2 AnD c == 3")
        conjunction = BinaryExpr("AND", UnaryExpr("NOT", self.b), self.c)
        self.assertEqual(expr, BinaryExpr("OR", self.a, conjunction))

    def test_logical_operators_associate_left(self) -> None:
        for op in ("AND", "OR"):
            with self.subTest(operator=op):
                expr = parse(f"a == 1 {op} b == 2 {op} c == 3")
                left = BinaryExpr(op, self.a, self.b)
                self.assertEqual(expr, BinaryExpr(op, left, self.c))

    def test_nested_parentheses_and_repeated_negation(self) -> None:
        expr = parse("not NOT ((a == 1 or b == 2) and c == 3)")
        group = BinaryExpr("AND", BinaryExpr("OR", self.a, self.b), self.c)
        self.assertEqual(expr, UnaryExpr("NOT", UnaryExpr("NOT", group)))

    def test_dotted_field_and_normalized_contains(self) -> None:
        expr = parse("user.profile.tags CoNtAiNs 'python'")
        field = FieldRef(("user", "profile", "tags"))
        self.assertEqual(expr, ComparisonExpr(field, "contains", Literal("python")))

    def test_empty_membership_list(self) -> None:
        expr = parse("x IN []")
        self.assertEqual(expr, ComparisonExpr(FieldRef(("x",)), "in", ListLiteral(())))

    def test_list_literal_types(self) -> None:
        expr = parse("x In [1, -2.0, false, null, 'a']")
        expected = (1, -2.0, False, None, "a")
        self.assertEqual(expr.value, ListLiteral(tuple(map(Literal, expected))))
        for literal, expected_value in zip(expr.value.items, expected):
            self.assertIs(type(literal.value), type(expected_value))

    def test_error_positions(self) -> None:
        for source, position in [
            ("", 0),
            ("x ==", 4),
            ("x == [1]", 5),
            ("x contains []", 11),
            ("x in 1", 5),
            ("x in [1,]", 8),
            ("(x == 1", 7),
            ("x in [1", 7),
            ("x == 1 y", 7),
            ("x. == 1", 3),
            ("x 1", 2),
            ("x == y", 5),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as error:
                    parse(source)
                self.assertEqual(error.exception.position, position)


class EvaluationTests(unittest.TestCase):
    def test_nested_mapping_lookup(self) -> None:
        expr = parse("user.name == 'Ada'")
        record = {"user": MappingProxyType({"name": "Ada"})}
        self.assertTrue(evaluate(expr, record))
        self.assertFalse(evaluate(expr, {"user": "Ada"}))

    def test_missing_field_and_explicit_null(self) -> None:
        for source, missing, explicit_null in [
            ("x == null", False, True),
            ("x != null", True, False),
            ("x in [null]", False, True),
        ]:
            with self.subTest(source=source):
                expr = parse(source)
                self.assertIs(evaluate(expr, {}), missing)
                self.assertIs(evaluate(expr, {"x": None}), explicit_null)

    def test_missing_field_skips_type_checks(self) -> None:
        for source in ("x < 1", "x contains 'a'"):
            with self.subTest(source=source):
                self.assertFalse(evaluate(parse(source), {}))

    def test_equality_distinguishes_booleans_from_numbers(self) -> None:
        for source, field_value, expected in [
            ("x == 1", True, False),
            ("x != 0", False, True),
            ("x == true", 1.0, False),
            ("x == 1.0", 1, True),
        ]:
            with self.subTest(source=source):
                self.assertIs(evaluate(parse(source), {"x": field_value}), expected)

    def test_numeric_and_string_ordering(self) -> None:
        for source, field_value, expected in [
            ("x < 2", 2, False),
            ("x <= 2.0", 2, True),
            ("x > 'a'", "b", True),
            ("x >= 'b'", "a", False),
        ]:
            with self.subTest(source=source):
                self.assertIs(evaluate(parse(source), {"x": field_value}), expected)

    def test_invalid_ordering(self) -> None:
        for source, field_value in [
            ("x < 1", True),
            ("x <= true", 1),
            ("x > 1", None),
            ("x >= null", "a"),
            ("x < 1", "0"),
            ("x > 1", []),
        ]:
            with self.subTest(source=source, field=field_value):
                with self.assertRaises(EvalError):
                    evaluate(parse(source), {"x": field_value})

    def test_membership_uses_strict_equality(self) -> None:
        expr = parse("x in ['a', 1]")
        self.assertFalse(evaluate(expr, {"x": True}))
        self.assertTrue(evaluate(expr, {"x": 1.0}))
        self.assertFalse(evaluate(parse("x in []"), {"x": 1}))

    def test_substring_and_sequence_containment(self) -> None:
        for source, field_value, expected in [
            ("x contains 'at'", "cat", True),
            ("x contains 1", [True], False),
            ("x contains 1", (0, 1.0), True),
        ]:
            with self.subTest(source=source, field=field_value):
                self.assertIs(evaluate(parse(source), {"x": field_value}), expected)

    def test_invalid_containment(self) -> None:
        expr = parse("x contains 1")
        for field_value in ("123", 1, True, None, {}):
            with self.subTest(field=field_value):
                with self.assertRaises(EvalError):
                    evaluate(expr, {"x": field_value})

    def test_short_circuit_skips_only_unneeded_operands(self) -> None:
        for op, short_circuit_result in [("AND", False), ("OR", True)]:
            with self.subTest(operator=op):
                expr = parse(f"flag == true {op} x < 1")
                record = {"flag": short_circuit_result, "x": None}
                self.assertIs(evaluate(expr, record), short_circuit_result)

                record["flag"] = not short_circuit_result
                with self.assertRaises(EvalError):
                    evaluate(expr, record)


class CompiledFilterTests(unittest.TestCase):
    def test_compile_and_match(self) -> None:
        source = "not archived == true"
        query = compile_filter(source)
        self.assertIsInstance(query, CompiledFilter)
        self.assertEqual(query.source, source)
        self.assertEqual(query.ast, parse(source))
        self.assertTrue(query.matches({}))
        self.assertFalse(query.matches({"archived": True}))

    def test_filter_records_preserves_order_and_identity(self) -> None:
        records = [{"n": 3}, {"n": 1}, {"n": 2}]
        matches = compile_filter("n >= 2").filter_records(iter(records))
        self.assertEqual(matches, [records[0], records[2]])
        self.assertIs(matches[0], records[0])

    def test_compiled_filter_and_ast_are_frozen(self) -> None:
        query = compile_filter("x == 1")
        with self.assertRaises(FrozenInstanceError):
            query.source = ""
        with self.assertRaises(FrozenInstanceError):
            query.ast.operator = "!="

    def test_deep_parentheses_and_negations(self) -> None:
        source = "NOT (" * 1501 + "x == 1" + ")" * 1501
        self.assertFalse(compile_filter(source).matches({"x": 1}))

    def test_long_boolean_chain(self) -> None:
        source = " OR ".join(["x == 0"] * 2000 + ["x == 1"])
        self.assertTrue(compile_filter(source).matches({"x": 1}))


class FilterErrorTests(unittest.TestCase):
    def test_shared_error_base_and_message(self) -> None:
        for error in (LexError("bad", 0), ParseError("bad", 1), EvalError("bad")):
            with self.subTest(error=error):
                self.assertIsInstance(error, FilterError)
                self.assertEqual(error.message, "bad")
