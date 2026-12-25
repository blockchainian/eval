import unittest
from collections import UserDict
from dataclasses import FrozenInstanceError

from filter_dsl import (
    BinaryExpr,
    ComparisonExpr,
    EvalError,
    FieldRef,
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
    def test_token_types(self) -> None:
        source = "(_field9.path == 'v' != 1 < 2 <= 3 > 4 >= 5 aNd oR NoT iN [True, FALSE, nUlL] CoNtAiNs)"
        expected = [
            TokenType.LPAREN, TokenType.IDENT, TokenType.DOT, TokenType.IDENT,
            TokenType.EQ, TokenType.STRING, TokenType.NEQ, TokenType.NUMBER,
            TokenType.LT, TokenType.NUMBER, TokenType.LTE, TokenType.NUMBER,
            TokenType.GT, TokenType.NUMBER, TokenType.GTE, TokenType.NUMBER,
            TokenType.AND, TokenType.OR, TokenType.NOT, TokenType.IN,
            TokenType.LBRACKET, TokenType.BOOL, TokenType.COMMA, TokenType.BOOL,
            TokenType.COMMA, TokenType.NULL, TokenType.RBRACKET, TokenType.CONTAINS,
            TokenType.RPAREN, TokenType.EOF,
        ]
        tokens = tokenize(source)

        self.assertEqual([token.type for token in tokens], expected)
        self.assertEqual(tokens[-1], Token(TokenType.EOF, "", len(source)))
        self.assertEqual([tokens[index].value for index in (21, 23, 25)], ["true", "false", "null"])

    def test_whitespace_and_identifier_spelling(self) -> None:
        self.assertEqual(
            tokenize(" \t\r\nOrder ANDy"),
            [Token(TokenType.IDENT, "Order", 4), Token(TokenType.IDENT, "ANDy", 10),
             Token(TokenType.EOF, "", 14)],
        )

    def test_strings_unescape_both_quote_styles(self) -> None:
        for quote in ('"', "'"):
            with self.subTest(quote=quote):
                source = " " + quote + r"""a\\\"\'\n\t""" + quote
                self.assertEqual(tokenize(source)[0], Token(TokenType.STRING, "a\\\"'\n\t", 1))

    def test_numbers_preserve_source_text(self) -> None:
        spellings = ["0", "42", "-7", "3.14", "-0.5"]
        tokens = tokenize(" ".join(spellings))
        self.assertEqual([token.value for token in tokens[:-1]], spellings)
        self.assertTrue(all(token.type is TokenType.NUMBER for token in tokens[:-1]))

    def test_lex_error_positions(self) -> None:
        cases = [("  'abc", 2), (r'x == "\q"', 6), ("x = 1", 2), ("x ! 1", 2),
                 ("x == -", 5), ("x == 3.", 6), ("x == @", 5), ("é == 1", 0)]
        for source, position in cases:
            with self.subTest(source=source):
                with self.assertRaises(LexError) as failure:
                    tokenize(source)
                self.assertEqual(failure.exception.position, position)


class ParserTests(unittest.TestCase):
    def test_precedence(self) -> None:
        first = parse("a == 1")
        second = parse("b == 2")
        third = parse("c == 3")
        self.assertEqual(
            parse("not a == 1 and b == 2 or c == 3"),
            BinaryExpr("OR", BinaryExpr("AND", UnaryExpr("NOT", first), second), third),
        )

    def test_binary_operators_associate_to_the_left(self) -> None:
        first = parse("a == 1")
        second = parse("b == 2")
        third = parse("c == 3")
        for operator in ("AND", "OR"):
            with self.subTest(operator=operator):
                source = f"a == 1 {operator} b == 2 {operator} c == 3"
                self.assertEqual(
                    parse(source), BinaryExpr(operator, BinaryExpr(operator, first, second), third)
                )

    def test_groups_and_chained_not(self) -> None:
        first = parse("a == 1")
        second = parse("b == 2")
        third = parse("c == 3")
        self.assertEqual(
            parse("NOT NOT ((a == 1 OR b == 2) AND (c == 3))"),
            UnaryExpr("NOT", UnaryExpr("NOT", BinaryExpr("AND", BinaryExpr("OR", first, second), third))),
        )

    def test_dotted_field_and_list_literals(self) -> None:
        field = FieldRef(("User", "profile", "id"))
        self.assertEqual(parse("User.profile.id In []"), ComparisonExpr(field, "in", ListLiteral(())))
        expr = parse("User.profile.id IN [-1, 2.5, true, null, 'x']")
        expected = ListLiteral(tuple(Literal(literal) for literal in (-1, 2.5, True, None, "x")))
        self.assertEqual(expr, ComparisonExpr(field, "in", expected))

    def test_error_positions(self) -> None:
        cases = [
            ("", 0), ("  ", 2), ("x ==", 4), ("x == [1]", 5), ("x in 1", 5),
            ("x in [1,]", 8), ("(x == 1", 7), ("x in [1", 7), ("x == 1 y", 7),
            ("x. == 1", 3), ("x in [[1]]", 6), ("x contains [1]", 11),
        ]
        for source, position in cases:
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as failure:
                    parse(source)
                self.assertEqual(failure.exception.position, position)

    def test_deep_grouping(self) -> None:
        depth = 2500
        source = "(" * depth + "x == 1" + ")" * depth
        self.assertEqual(parse(source), parse("x == 1"))

    def test_large_integer_is_parsed_exactly(self) -> None:
        source = "x == 1" + "0" * 5000
        self.assertEqual(parse(source), ComparisonExpr(FieldRef(("x",)), "==", Literal(10 ** 5000)))


class EvaluatorTests(unittest.TestCase):
    def test_nested_lookup_uses_mapping_protocol(self) -> None:
        record = UserDict({"user": UserDict({"profile": {"name": "Ada"}})})
        self.assertTrue(evaluate(parse("user.profile.name == 'Ada'"), record))

    def test_missing_and_null_are_distinct(self) -> None:
        cases = [
            ("x.y == null", {}, False), ("x.y == null", {"x": {"y": None}}, True),
            ("x.y != null", {"x": None}, True), ("x.y != null", {"x": {"y": None}}, False),
            ("x < 1", {}, False), ("x in [null]", {}, False),
            ("x contains 'a'", {}, False), ("x in [null]", {"x": None}, True),
        ]
        for source, record, expected in cases:
            with self.subTest(source=source, record=record):
                self.assertIs(evaluate(parse(source), record), expected)

    def test_strict_equality(self) -> None:
        cases = [
            ("x == 1", True, False), ("x != 1", True, True), ("x != 0", False, True),
            ("x == 1.0", True, False), ("x == 1.0", 1, True), ("x == true", 1, False),
            ("x == true", True, True), ("x == '1'", 1, False),
        ]
        for source, field, expected in cases:
            with self.subTest(source=source, field=field):
                self.assertIs(evaluate(parse(source), {"x": field}), expected)

    def test_valid_ordering(self) -> None:
        cases = [("x < 2.5", 2, True), ("x <= 2", 2.0, True),
                 ("x > 'a'", "b", True), ("x >= 'b'", "a", False)]
        for source, field, expected in cases:
            with self.subTest(source=source, field=field):
                self.assertIs(evaluate(parse(source), {"x": field}), expected)

    def test_invalid_ordering(self) -> None:
        cases = [("x < 2", True), ("x < 2", None), ("x < 2", "1"),
                 ("x < 2", []), ("x < 2", {}), ("x < false", 1)]
        for source, field in cases:
            with self.subTest(source=source, field=field):
                with self.assertRaises(EvalError):
                    evaluate(parse(source), {"x": field})

    def test_membership_uses_strict_equality(self) -> None:
        cases = [("x in [0, 1.0]", True, False), ("x in [false, true]", 0, False),
                 ("x in [true, 1.0]", 1, True), ("x in []", 1, False)]
        for source, field, expected in cases:
            with self.subTest(source=source, field=field):
                self.assertIs(evaluate(parse(source), {"x": field}), expected)

    def test_valid_containment(self) -> None:
        cases = [("x ConTAins 'at'", "cat", True), ("x contains 'a'", "dog", False),
                 ("x contains 1", [True], False), ("x contains 1.0", (False, 1), True),
                 ("x contains null", [None], True), ("x contains false", (0,), False)]
        for source, field, expected in cases:
            with self.subTest(source=source, field=field):
                self.assertIs(evaluate(parse(source), {"x": field}), expected)

    def test_invalid_containment(self) -> None:
        cases = [("x contains 1", "1"), ("x contains 'a'", 1),
                 ("x contains 'a'", True), ("x contains 'a'", None), ("x contains 'a'", {})]
        for source, field in cases:
            with self.subTest(source=source, field=field):
                with self.assertRaises(EvalError):
                    evaluate(parse(source), {"x": field})

    def test_short_circuit_skips_rhs_errors(self) -> None:
        record = {"flag": True, "score": None}
        self.assertFalse(evaluate(parse("flag == false AND score > 1"), record))
        self.assertTrue(evaluate(parse("flag == true OR score > 1"), record))
        for source in ("flag == true AND score > 1", "flag == false OR score > 1"):
            with self.subTest(source=source):
                with self.assertRaises(EvalError):
                    evaluate(parse(source), record)

    def test_composed_boolean_expression(self) -> None:
        expression = parse("NOT (x == 1 OR x == 2) AND x == 3")
        self.assertTrue(evaluate(expression, {"x": 3}))
        self.assertFalse(evaluate(expression, {"x": 1}))
        self.assertFalse(evaluate(expression, {"x": 4}))

    def test_long_boolean_chains(self) -> None:
        expression = parse(" AND ".join(["NOT " * 2501 + "x == 0"] + ["x == 1"] * 2500))
        self.assertTrue(evaluate(expression, {"x": 1}))


class CompiledFilterTests(unittest.TestCase):
    def test_compiled_filter_reuses_ast_across_records(self) -> None:
        source = "score >= 5"
        compiled = compile_filter(source)
        first = {"score": 5}
        second = {"score": 2}
        third = {"score": 7}

        self.assertEqual(compiled.source, source)
        self.assertEqual(compiled.ast, parse(source))
        self.assertTrue(compiled.matches(first))
        self.assertFalse(compiled.matches(second))
        matches = compiled.filter_records(iter([first, second, third]))
        self.assertEqual(matches, [first, third])
        self.assertIs(matches[0], first)
        self.assertIs(matches[1], third)

    def test_compiled_filter_and_ast_are_immutable(self) -> None:
        compiled = compile_filter("score >= 5")
        with self.assertRaises(FrozenInstanceError):
            setattr(compiled, "source", "")
        with self.assertRaises(FrozenInstanceError):
            setattr(compiled.ast, "operator", "==")
