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
    def test_identifiers_whitespace_and_offsets(self) -> None:
        source = " \t_A2.\r\norange trueish "
        self.assertEqual(tokenize(source), [
            Token(TokenType.IDENT, "_A2", 2),
            Token(TokenType.DOT, ".", 5),
            Token(TokenType.IDENT, "orange", 8),
            Token(TokenType.IDENT, "trueish", 15),
            Token(TokenType.EOF, "", len(source)),
        ])

    def test_case_insensitive_keywords(self) -> None:
        tokens = tokenize("anD Or nOt iN conTAINS True fALSE nULL")
        self.assertEqual([token.type for token in tokens], [
            TokenType.AND, TokenType.OR, TokenType.NOT, TokenType.IN,
            TokenType.CONTAINS, TokenType.BOOL, TokenType.BOOL, TokenType.NULL,
            TokenType.EOF,
        ])
        self.assertEqual([token.value for token in tokens[5:8]], ["true", "false", "null"])

    def test_punctuation_and_comparisons(self) -> None:
        tokens = tokenize("()[],.==!=<<=>>=")
        self.assertEqual([token.type for token in tokens], [
            TokenType.LPAREN, TokenType.RPAREN, TokenType.LBRACKET,
            TokenType.RBRACKET, TokenType.COMMA, TokenType.DOT, TokenType.EQ,
            TokenType.NEQ, TokenType.LT, TokenType.LTE, TokenType.GT,
            TokenType.GTE, TokenType.EOF,
        ])

    def test_strings_decode_escapes_in_both_quote_styles(self) -> None:
        for quote in ("'", '"'):
            with self.subTest(quote=quote):
                source = "  " + quote + r"""\\\"\'\n\t""" + quote
                self.assertEqual(tokenize(source)[0], Token(TokenType.STRING, "\\\"'\n\t", 2))

    def test_signed_numbers_preserve_spelling(self) -> None:
        source = "0 42 -7 3.14 -0.5"
        expected = [Token(TokenType.NUMBER, part, source.index(part)) for part in source.split()]
        self.assertEqual(tokenize(source)[:-1], expected)

    def test_error_offsets(self) -> None:
        for source, position in [
            ("x == 'open", 5), (r'"a\q"', 2), ("x = 1", 2), (" !", 1),
            ("x == -", 5), ("3.", 1), ("a@", 1), ("café", 3),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(LexError) as error:
                    tokenize(source)
                self.assertEqual(error.exception.position, position)
                self.assertIsInstance(error.exception, FilterError)
                self.assertTrue(error.exception.message)


class ParserTests(unittest.TestCase):
    def setUp(self) -> None:
        self.a = ComparisonExpr(FieldRef(("a",)), "==", Literal(1))
        self.b = ComparisonExpr(FieldRef(("b",)), "==", Literal(2))
        self.c = ComparisonExpr(FieldRef(("c",)), "==", Literal(3))

    def test_precedence(self) -> None:
        expression = parse("a == 1 or b == 2 AnD not c == 3")
        conjunction = BinaryExpr("AND", self.b, UnaryExpr("NOT", self.c))
        self.assertEqual(expression, BinaryExpr("OR", self.a, conjunction))

    def test_left_associativity(self) -> None:
        for operator in ("AND", "OR"):
            with self.subTest(operator=operator):
                expression = parse(f"a == 1 {operator} b == 2 {operator} c == 3")
                left = BinaryExpr(operator, self.a, self.b)
                self.assertEqual(expression, BinaryExpr(operator, left, self.c))

    def test_nested_groups_and_chained_negation(self) -> None:
        expression = parse("not NOT ((a==1 or b==2) and c==3)")
        group = BinaryExpr("AND", BinaryExpr("OR", self.a, self.b), self.c)
        self.assertEqual(expression, UnaryExpr("NOT", UnaryExpr("NOT", group)))

    def test_dotted_field_and_normalized_operator(self) -> None:
        expression = parse("user.profile.Name ConTains 'Al'")
        field = FieldRef(("user", "profile", "Name"))
        self.assertEqual(expression, ComparisonExpr(field, "contains", Literal("Al")))

    def test_membership_lists_and_literal_types(self) -> None:
        field = FieldRef(("x",))
        self.assertEqual(parse("x IN []"), ComparisonExpr(field, "in", ListLiteral(())))

        expression = parse('x In ["ok", -2, 3.0, true, false, null]')
        expected = ("ok", -2, 3.0, True, False, None)
        literals = ListLiteral(tuple(Literal(element) for element in expected))
        self.assertEqual(expression, ComparisonExpr(field, "in", literals))
        self.assertEqual(tuple(type(literal.value) for literal in expression.value.items),
                         tuple(map(type, expected)))

    def test_immutable_ast(self) -> None:
        with self.assertRaises(FrozenInstanceError):
            setattr(parse("a == 1"), "operator", "!=")

    def test_syntax_error_offsets(self) -> None:
        for source, position in [
            ("", 0), ("  ", 2), ("x ==", 4), ("x == [1]", 5), ("x in 1", 5),
            ("x contains []", 11), ("x in [1,]", 8), ("(x == 1", 7),
            ("x in [1", 7), ("x == 1 y", 7), ("x. == 1", 3), ("x 1", 2),
            ("x == y", 5), ("x in [1 2]", 8), ("x == 1 AND", 10),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as error:
                    parse(source)
                self.assertEqual(error.exception.position, position)
                self.assertIsInstance(error.exception, FilterError)
                self.assertTrue(error.exception.message)


class EvaluationTests(unittest.TestCase):
    def test_nested_mappings_and_non_mapping_intermediate(self) -> None:
        expression = parse("user.name == 'Ada'")
        self.assertTrue(evaluate(expression, UserDict(user=UserDict(name="Ada"))))
        self.assertFalse(evaluate(expression, {"user": [{"name": "Ada"}]}))

    def test_missing_and_explicit_null(self) -> None:
        for source, missing, present in [
            ("x == null", False, True), ("x != null", True, False),
            ("x in [null]", False, True),
        ]:
            with self.subTest(source=source):
                expression = parse(source)
                self.assertIs(evaluate(expression, {}), missing)
                self.assertIs(evaluate(expression, {"x": None}), present)

    def test_missing_skips_type_checks(self) -> None:
        for source in ("x < 1", "x contains true"):
            with self.subTest(source=source):
                self.assertFalse(evaluate(parse(source), {}))

    def test_strict_equality(self) -> None:
        for source, field, expected in [
            ("x == 1", True, False), ("x != 0", False, True),
            ("x == 1.0", True, False), ("x == true", 1, False),
            ("x == 1.0", 1, True), ("x == false", False, True),
        ]:
            with self.subTest(source=source, field=field):
                self.assertIs(evaluate(parse(source), {"x": field}), expected)

    def test_ordering(self) -> None:
        for source, field, expected in [
            ("x < 2.5", 2, True), ("x <= 2", 2.0, True),
            ("x > 'a'", "a", False), ("x >= 'abc'", "abd", True),
        ]:
            with self.subTest(source=source):
                self.assertIs(evaluate(parse(source), {"x": field}), expected)

    def test_invalid_ordering(self) -> None:
        for source, field in [
            ("x < 1", True), ("x > false", 1), ("x <= 2", None),
            ("x > null", 3), ("x >= 1", "2"), ("x < 'a'", []),
        ]:
            with self.subTest(source=source, field=field):
                with self.assertRaises(EvalError) as error:
                    evaluate(parse(source), {"x": field})
                self.assertIsInstance(error.exception, FilterError)
                self.assertTrue(error.exception.message)

    def test_strict_membership(self) -> None:
        expression = parse("x in [1, 'ok']")
        self.assertFalse(evaluate(expression, {"x": True}))
        self.assertTrue(evaluate(expression, {"x": 1.0}))
        self.assertFalse(evaluate(parse("x in []"), {"x": None}))

    def test_substring_and_sequence_containment(self) -> None:
        for source, field, expected in [
            ("x contains 'bc'", "abcd", True), ("x contains 'Bc'", "abcd", False),
            ("x contains 1", [True], False), ("x contains true", (1.0,), False),
            ("x contains 1", (None, 1.0), True), ("x contains null", [None], True),
        ]:
            with self.subTest(source=source, field=field):
                self.assertIs(evaluate(parse(source), {"x": field}), expected)

    def test_invalid_containment(self) -> None:
        expression = parse("x contains 1")
        for field in ("123", 1, True, None, {}):
            with self.subTest(field=field), self.assertRaises(EvalError):
                evaluate(expression, {"x": field})

    def test_short_circuit_skips_only_unneeded_operands(self) -> None:
        for operator, skip_when in [("AND", False), ("OR", True)]:
            with self.subTest(operator=operator):
                expression = parse(f"enabled == true {operator} x > 1")
                self.assertIs(evaluate(expression, {"enabled": skip_when, "x": None}), skip_when)
                with self.assertRaises(EvalError):
                    evaluate(expression, {"enabled": not skip_when, "x": None})

    def test_deep_groups_and_long_chains(self) -> None:
        depth = 2000
        grouped = "(" * depth + "x == 1" + ")" * depth
        chain = " AND ".join(["x == 1"] * depth)
        for source in (grouped, chain, "NOT " * depth + "x == 1"):
            with self.subTest(prefix=source[:12]):
                self.assertTrue(evaluate(parse(source), {"x": 1}))


class CompiledFilterTests(unittest.TestCase):
    def test_reuse_and_filter_an_iterator_in_order(self) -> None:
        source = " NOT disabled == true "
        compiled = compile_filter(source)
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, source)
        self.assertEqual(compiled.ast, parse(source))

        records = [{"disabled": False}, {"disabled": True}, {}]
        self.assertTrue(compiled.matches(records[0]))
        self.assertFalse(compiled.matches(records[1]))
        self.assertEqual(compiled.filter_records(iter(records)), [records[0], records[2]])
