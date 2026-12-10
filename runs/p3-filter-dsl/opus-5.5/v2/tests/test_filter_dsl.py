import dataclasses
import unittest
from collections import OrderedDict

import filter_dsl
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


def _cmp(path: str, operator: str, value: object) -> ComparisonExpr:
    if operator == "in":
        rhs: Literal | ListLiteral = ListLiteral(tuple(Literal(v) for v in value))  # type: ignore[union-attr]
    else:
        rhs = Literal(value)  # type: ignore[arg-type]

    return ComparisonExpr(FieldRef(tuple(path.split("."))), operator, rhs)


class TestPublicApi(unittest.TestCase):
    def test_all_exports(self) -> None:
        expected = {
            "FilterError", "LexError", "ParseError", "EvalError",
            "TokenType", "Token", "tokenize",
            "FieldRef", "Literal", "ListLiteral", "ComparisonExpr", "UnaryExpr", "BinaryExpr", "Expr",
            "parse", "evaluate", "CompiledFilter", "compile_filter",
        }

        self.assertEqual(set(filter_dsl.__all__), expected)
        for name in expected:
            self.assertTrue(hasattr(filter_dsl, name), name)


class TestErrors(unittest.TestCase):
    def test_hierarchy(self) -> None:
        for cls in (LexError, ParseError, EvalError):
            self.assertTrue(issubclass(cls, FilterError))
        self.assertTrue(issubclass(FilterError, Exception))

    def test_lex_error_attributes(self) -> None:
        err = LexError("bad", 3)

        self.assertEqual(err.message, "bad")
        self.assertEqual(err.position, 3)

    def test_parse_error_attributes(self) -> None:
        err = ParseError("oops", 7)

        self.assertEqual(err.message, "oops")
        self.assertEqual(err.position, 7)

    def test_eval_error_attributes(self) -> None:
        err = EvalError("nope")

        self.assertEqual(err.message, "nope")


class TestLexer(unittest.TestCase):
    class TokenTypes(unittest.TestCase):
        def test_empty_source_yields_only_eof(self) -> None:
            self.assertEqual(tokenize(""), [Token(TokenType.EOF, "", 0)])

        def test_eof_position_is_source_length(self) -> None:
            source = "  a  "

            tokens = tokenize(source)

            self.assertEqual(tokens[-1], Token(TokenType.EOF, "", len(source)))

        def test_punctuation_and_operators(self) -> None:
            source = "( ) [ ] , . == != <= >= < >"

            tokens = tokenize(source)

            self.assertEqual(
                [(t.type, t.value, t.position) for t in tokens],
                [
                    (TokenType.LPAREN, "(", 0),
                    (TokenType.RPAREN, ")", 2),
                    (TokenType.LBRACKET, "[", 4),
                    (TokenType.RBRACKET, "]", 6),
                    (TokenType.COMMA, ",", 8),
                    (TokenType.DOT, ".", 10),
                    (TokenType.EQ, "==", 12),
                    (TokenType.NEQ, "!=", 15),
                    (TokenType.LTE, "<=", 18),
                    (TokenType.GTE, ">=", 21),
                    (TokenType.LT, "<", 24),
                    (TokenType.GT, ">", 26),
                    (TokenType.EOF, "", 27),
                ],
            )

        def test_operators_without_whitespace(self) -> None:
            tokens = tokenize("a<=1")

            self.assertEqual(
                [t.type for t in tokens],
                [TokenType.IDENT, TokenType.LTE, TokenType.NUMBER, TokenType.EOF],
            )

        def test_identifiers(self) -> None:
            tokens = tokenize("_a1 B_2 user")

            self.assertEqual(
                [(t.type, t.value, t.position) for t in tokens[:-1]],
                [
                    (TokenType.IDENT, "_a1", 0),
                    (TokenType.IDENT, "B_2", 4),
                    (TokenType.IDENT, "user", 8),
                ],
            )

        def test_dotted_path_tokens(self) -> None:
            tokens = tokenize("a.b.c")

            self.assertEqual(
                [t.type for t in tokens],
                [TokenType.IDENT, TokenType.DOT, TokenType.IDENT, TokenType.DOT, TokenType.IDENT, TokenType.EOF],
            )

        def test_whitespace_skipped(self) -> None:
            tokens = tokenize(" \t\n\ra\r\n")

            self.assertEqual(tokens, [Token(TokenType.IDENT, "a", 4), Token(TokenType.EOF, "", 7)])

        def test_token_is_frozen(self) -> None:
            token = tokenize("a")[0]

            with self.assertRaises(dataclasses.FrozenInstanceError):
                token.value = "b"  # type: ignore[misc]

    class Keywords(unittest.TestCase):
        def test_logical_keywords_case_insensitive(self) -> None:
            cases = {
                TokenType.AND: ["AND", "and", "And", "aNd"],
                TokenType.OR: ["OR", "or", "Or"],
                TokenType.NOT: ["NOT", "not", "Not"],
                TokenType.IN: ["IN", "in", "In"],
                TokenType.CONTAINS: ["CONTAINS", "contains", "Contains"],
            }

            for token_type, spellings in cases.items():
                for spelling in spellings:
                    with self.subTest(spelling=spelling):
                        self.assertEqual(tokenize(spelling)[0].type, token_type)

        def test_bool_normalized_lowercase(self) -> None:
            for spelling, expected in [("true", "true"), ("TRUE", "true"), ("True", "true"),
                                       ("false", "false"), ("FALSE", "false"), ("fAlSe", "false")]:
                with self.subTest(spelling=spelling):
                    self.assertEqual(tokenize(spelling)[0], Token(TokenType.BOOL, expected, 0))

        def test_null_normalized_lowercase(self) -> None:
            for spelling in ["null", "NULL", "Null"]:
                with self.subTest(spelling=spelling):
                    self.assertEqual(tokenize(spelling)[0], Token(TokenType.NULL, "null", 0))

        def test_keyword_prefix_is_identifier(self) -> None:
            for source in ["android", "order", "nothing", "inside", "truex", "nullable", "contains_x"]:
                with self.subTest(source=source):
                    self.assertEqual(tokenize(source)[0], Token(TokenType.IDENT, source, 0))

    class Strings(unittest.TestCase):
        def test_double_quoted(self) -> None:
            self.assertEqual(tokenize('"hello"')[0], Token(TokenType.STRING, "hello", 0))

        def test_single_quoted(self) -> None:
            self.assertEqual(tokenize("'hello'")[0], Token(TokenType.STRING, "hello", 0))

        def test_empty_string(self) -> None:
            self.assertEqual(tokenize('""')[0], Token(TokenType.STRING, "", 0))
            self.assertEqual(tokenize("''")[0], Token(TokenType.STRING, "", 0))

        def test_position_is_opening_quote(self) -> None:
            tokens = tokenize('x == "abc"')

            self.assertEqual(tokens[2], Token(TokenType.STRING, "abc", 5))
            self.assertEqual(tokens[3].position, 10)

        def test_escapes(self) -> None:
            cases = [
                (r'"a\\b"', "a\\b"),
                (r'"a\"b"', 'a"b'),
                (r'"a\'b"', "a'b"),
                (r"'a\'b'", "a'b"),
                (r"'a\"b'", 'a"b'),
                (r'"a\nb"', "a\nb"),
                (r'"a\tb"', "a\tb"),
                (r'"\\\n\t"', "\\\n\t"),
            ]

            for source, expected in cases:
                with self.subTest(source=source):
                    self.assertEqual(tokenize(source)[0], Token(TokenType.STRING, expected, 0))

        def test_other_quote_kind_inside_without_escape(self) -> None:
            self.assertEqual(tokenize("\"it's\"")[0].value, "it's")
            self.assertEqual(tokenize("'say \"hi\"'")[0].value, 'say "hi"')

        def test_keywords_and_symbols_inside_string_are_literal(self) -> None:
            tokens = tokenize('"a AND (b)"')

            self.assertEqual(tokens, [Token(TokenType.STRING, "a AND (b)", 0), Token(TokenType.EOF, "", 11)])

    class Numbers(unittest.TestCase):
        def test_number_forms(self) -> None:
            for source in ["0", "42", "-7", "3.14", "-0.5", "007", "10.25"]:
                with self.subTest(source=source):
                    self.assertEqual(tokenize(source), [Token(TokenType.NUMBER, source, 0),
                                                        Token(TokenType.EOF, "", len(source))])

        def test_negative_number_after_operator(self) -> None:
            tokens = tokenize("x>=-3.5")

            self.assertEqual(tokens[2], Token(TokenType.NUMBER, "-3.5", 3))

        def test_number_inside_list(self) -> None:
            tokens = tokenize("[1,-2]")

            self.assertEqual(
                [(t.type, t.value) for t in tokens],
                [(TokenType.LBRACKET, "["), (TokenType.NUMBER, "1"), (TokenType.COMMA, ","),
                 (TokenType.NUMBER, "-2"), (TokenType.RBRACKET, "]"), (TokenType.EOF, "")],
            )

    class Errors(unittest.TestCase):
        def test_unterminated_string_at_opening_quote(self) -> None:
            for source, position in [('"abc', 0), ("x == 'abc", 5), ('"abc\'', 0), ("'", 0)]:
                with self.subTest(source=source):
                    with self.assertRaises(LexError) as ctx:
                        tokenize(source)
                    self.assertEqual(ctx.exception.position, position)

        def test_backslash_at_end_is_unterminated(self) -> None:
            with self.assertRaises(LexError) as ctx:
                tokenize('x == "ab\\')

            self.assertEqual(ctx.exception.position, 5)

        def test_invalid_escape_at_backslash(self) -> None:
            for source, position in [(r'"a\qb"', 2), (r"x == 'ab\r'", 8), (r'"\x41"', 1), (r'"ok\0"', 3)]:
                with self.subTest(source=source):
                    with self.assertRaises(LexError) as ctx:
                        tokenize(source)
                    self.assertEqual(ctx.exception.position, position)

        def test_lone_equals(self) -> None:
            with self.assertRaises(LexError) as ctx:
                tokenize("x = 1")

            self.assertEqual(ctx.exception.position, 2)

        def test_lone_bang(self) -> None:
            for source, position in [("x ! 1", 2), ("!", 0), ("x !< 1", 2)]:
                with self.subTest(source=source):
                    with self.assertRaises(LexError) as ctx:
                        tokenize(source)
                    self.assertEqual(ctx.exception.position, position)

        def test_lone_minus(self) -> None:
            for source, position in [("x == -", 5), ("x == - 1", 5), ("-a", 0), ("-.5", 0)]:
                with self.subTest(source=source):
                    with self.assertRaises(LexError) as ctx:
                        tokenize(source)
                    self.assertEqual(ctx.exception.position, position)

        def test_trailing_dot_at_dot(self) -> None:
            for source, position in [("3.", 1), ("x == 3.", 6), ("x == -12.", 8), ("3.a", 1)]:
                with self.subTest(source=source):
                    with self.assertRaises(LexError) as ctx:
                        tokenize(source)
                    self.assertEqual(ctx.exception.position, position)

        def test_unexpected_characters(self) -> None:
            for source, position in [("x == 1 & y", 7), ("@", 0), ("a | b", 2), ("x == 1;", 6),
                                     ("é", 0), ("a + 1", 2), ("{", 0)]:
                with self.subTest(source=source):
                    with self.assertRaises(LexError) as ctx:
                        tokenize(source)
                    self.assertEqual(ctx.exception.position, position)

        def test_lex_error_is_filter_error(self) -> None:
            with self.assertRaises(FilterError):
                tokenize("=")


class TestParser(unittest.TestCase):
    class Comparisons(unittest.TestCase):
        def test_simple_comparison_operators(self) -> None:
            for op in ["==", "!=", "<", "<=", ">", ">="]:
                with self.subTest(op=op):
                    self.assertEqual(parse(f"age {op} 30"), _cmp("age", op, 30))

        def test_literal_kinds(self) -> None:
            cases = [
                ('x == "s"', "s"),
                ("x == 's'", "s"),
                ("x == 42", 42),
                ("x == -7", -7),
                ("x == 3.14", 3.14),
                ("x == -0.5", -0.5),
                ("x == true", True),
                ("x == FALSE", False),
                ("x == null", None),
                ("x == NULL", None),
            ]

            for source, value in cases:
                with self.subTest(source=source):
                    expr = parse(source)
                    self.assertIsInstance(expr, ComparisonExpr)
                    self.assertIsInstance(expr.value, Literal)
                    self.assertEqual(expr.value.value, value)
                    self.assertIs(type(expr.value.value), type(value))

        def test_number_int_vs_float(self) -> None:
            self.assertIs(type(parse("x == 1").value.value), int)  # type: ignore[union-attr]
            self.assertIs(type(parse("x == 1.0").value.value), float)  # type: ignore[union-attr]

        def test_contains_normalized_lowercase(self) -> None:
            for source in ['tags contains "a"', 'tags CONTAINS "a"', 'tags Contains "a"']:
                with self.subTest(source=source):
                    self.assertEqual(parse(source), _cmp("tags", "contains", "a"))

        def test_in_normalized_lowercase(self) -> None:
            for source in ["x in [1]", "x IN [1]", "x In [1]"]:
                with self.subTest(source=source):
                    self.assertEqual(parse(source), _cmp("x", "in", [1]))

        def test_in_list_items(self) -> None:
            expr = parse("x in [1, 2.5, 'a', true, null]")

            self.assertEqual(
                expr,
                ComparisonExpr(
                    FieldRef(("x",)),
                    "in",
                    ListLiteral((Literal(1), Literal(2.5), Literal("a"), Literal(True), Literal(None))),
                ),
            )

        def test_in_empty_list(self) -> None:
            self.assertEqual(parse("x in []"), ComparisonExpr(FieldRef(("x",)), "in", ListLiteral(())))

        def test_dotted_field_path(self) -> None:
            self.assertEqual(parse("user.address.city == 'Paris'"), _cmp("user.address.city", "==", "Paris"))

        def test_dotted_field_path_with_whitespace(self) -> None:
            self.assertEqual(parse("a . b == 1").field, FieldRef(("a", "b")))  # type: ignore[union-attr]

    class Precedence(unittest.TestCase):
        def test_and_binds_tighter_than_or(self) -> None:
            expr = parse("a == 1 OR b == 2 AND c == 3")

            self.assertEqual(
                expr,
                BinaryExpr("OR", _cmp("a", "==", 1), BinaryExpr("AND", _cmp("b", "==", 2), _cmp("c", "==", 3))),
            )

        def test_and_binds_tighter_than_or_left(self) -> None:
            expr = parse("a == 1 AND b == 2 OR c == 3")

            self.assertEqual(
                expr,
                BinaryExpr("OR", BinaryExpr("AND", _cmp("a", "==", 1), _cmp("b", "==", 2)), _cmp("c", "==", 3)),
            )

        def test_not_binds_tighter_than_and(self) -> None:
            expr = parse("NOT a == 1 AND b == 2")

            self.assertEqual(
                expr,
                BinaryExpr("AND", UnaryExpr("NOT", _cmp("a", "==", 1)), _cmp("b", "==", 2)),
            )

        def test_not_binds_tighter_than_or(self) -> None:
            expr = parse("a == 1 OR NOT b == 2")

            self.assertEqual(expr, BinaryExpr("OR", _cmp("a", "==", 1), UnaryExpr("NOT", _cmp("b", "==", 2))))

        def test_and_left_associative(self) -> None:
            expr = parse("a == 1 AND b == 2 AND c == 3")

            self.assertEqual(
                expr,
                BinaryExpr("AND", BinaryExpr("AND", _cmp("a", "==", 1), _cmp("b", "==", 2)), _cmp("c", "==", 3)),
            )

        def test_or_left_associative(self) -> None:
            expr = parse("a == 1 OR b == 2 OR c == 3")

            self.assertEqual(
                expr,
                BinaryExpr("OR", BinaryExpr("OR", _cmp("a", "==", 1), _cmp("b", "==", 2)), _cmp("c", "==", 3)),
            )

        def test_parentheses_override_precedence(self) -> None:
            expr = parse("(a == 1 OR b == 2) AND c == 3")

            self.assertEqual(
                expr,
                BinaryExpr("AND", BinaryExpr("OR", _cmp("a", "==", 1), _cmp("b", "==", 2)), _cmp("c", "==", 3)),
            )

        def test_nested_parentheses(self) -> None:
            expr = parse("((a == 1)) AND (b == 2 OR (c == 3 AND (d == 4)))")

            self.assertEqual(
                expr,
                BinaryExpr(
                    "AND",
                    _cmp("a", "==", 1),
                    BinaryExpr("OR", _cmp("b", "==", 2), BinaryExpr("AND", _cmp("c", "==", 3), _cmp("d", "==", 4))),
                ),
            )

        def test_not_applies_to_parenthesized_group(self) -> None:
            expr = parse("NOT (a == 1 OR b == 2)")

            self.assertEqual(expr, UnaryExpr("NOT", BinaryExpr("OR", _cmp("a", "==", 1), _cmp("b", "==", 2))))

        def test_chained_not(self) -> None:
            self.assertEqual(parse("NOT NOT a == 1"), UnaryExpr("NOT", UnaryExpr("NOT", _cmp("a", "==", 1))))
            self.assertEqual(
                parse("not NOT Not a == 1"),
                UnaryExpr("NOT", UnaryExpr("NOT", UnaryExpr("NOT", _cmp("a", "==", 1)))),
            )

        def test_logical_operators_normalized_uppercase(self) -> None:
            expr = parse("not a == 1 and b == 2 or c == 3")

            self.assertEqual(
                expr,
                BinaryExpr(
                    "OR",
                    BinaryExpr("AND", UnaryExpr("NOT", _cmp("a", "==", 1)), _cmp("b", "==", 2)),
                    _cmp("c", "==", 3),
                ),
            )

    class AstNodes(unittest.TestCase):
        def test_nodes_are_frozen(self) -> None:
            expr = parse("NOT a.b in [1] AND c == 2")

            with self.assertRaises(dataclasses.FrozenInstanceError):
                expr.operator = "OR"  # type: ignore[misc,union-attr]
            with self.assertRaises(dataclasses.FrozenInstanceError):
                expr.left.operand.field.path = ("z",)  # type: ignore[misc,union-attr]
            with self.assertRaises(dataclasses.FrozenInstanceError):
                expr.right.value.value = 3  # type: ignore[misc,union-attr]

        def test_nodes_use_tuples(self) -> None:
            expr = parse("a.b in [1, 2]")

            self.assertIsInstance(expr.field.path, tuple)  # type: ignore[union-attr]
            self.assertIsInstance(expr.value.items, tuple)  # type: ignore[union-attr]

        def test_nodes_are_hashable(self) -> None:
            self.assertEqual(hash(parse("a in [1] OR NOT b == 2")), hash(parse("a IN [1] or not b == 2")))

    class Errors(unittest.TestCase):
        def assert_parse_error(self, source: str, position: int) -> None:
            with self.assertRaises(ParseError) as ctx:
                parse(source)
            self.assertEqual(ctx.exception.position, position, source)

        def test_empty_input(self) -> None:
            self.assert_parse_error("", 0)

        def test_whitespace_only_input(self) -> None:
            self.assert_parse_error("   ", 3)

        def test_missing_rhs(self) -> None:
            self.assert_parse_error("x ==", 4)
            self.assert_parse_error("x == AND y == 1", 5)
            self.assert_parse_error("x in", 4)
            self.assert_parse_error("(x > )", 5)

        def test_missing_operator(self) -> None:
            self.assert_parse_error("x", 1)
            self.assert_parse_error("x 1", 2)
            self.assert_parse_error("x y", 2)

        def test_missing_field(self) -> None:
            self.assert_parse_error("== 1", 0)
            self.assert_parse_error("1 == 1", 0)
            self.assert_parse_error("'a' == x", 0)

        def test_rhs_must_be_literal_not_identifier(self) -> None:
            self.assert_parse_error("x == y", 5)

        def test_list_rhs_for_scalar_operator(self) -> None:
            self.assert_parse_error("x == [1]", 5)
            self.assert_parse_error("x != []", 5)
            self.assert_parse_error("x < [1]", 4)
            self.assert_parse_error("tags contains ['a']", 14)

        def test_scalar_rhs_for_in(self) -> None:
            self.assert_parse_error("x in 1", 5)
            self.assert_parse_error("x in 'a'", 5)
            self.assert_parse_error("x in null", 5)

        def test_list_trailing_comma(self) -> None:
            self.assert_parse_error("x in [1,]", 8)

        def test_list_leading_or_double_comma(self) -> None:
            self.assert_parse_error("x in [,1]", 6)
            self.assert_parse_error("x in [1,,2]", 8)

        def test_list_missing_comma(self) -> None:
            self.assert_parse_error("x in [1 2]", 8)

        def test_list_non_literal_item(self) -> None:
            self.assert_parse_error("x in [y]", 6)
            self.assert_parse_error("x in [[1]]", 6)

        def test_unclosed_bracket(self) -> None:
            self.assert_parse_error("x in [1, 2", 10)
            self.assert_parse_error("x in [", 6)

        def test_unclosed_paren(self) -> None:
            self.assert_parse_error("(x == 1", 7)
            self.assert_parse_error("((x == 1)", 9)
            self.assert_parse_error("(", 1)

        def test_trailing_tokens(self) -> None:
            self.assert_parse_error("x == 1 y", 7)
            self.assert_parse_error("x == 1)", 6)
            self.assert_parse_error("x == 1 2", 7)
            self.assert_parse_error("(x == 1) (y == 2)", 9)

        def test_dangling_logical_operator(self) -> None:
            self.assert_parse_error("x == 1 AND", 10)
            self.assert_parse_error("x == 1 OR OR y == 2", 10)
            self.assert_parse_error("AND x == 1", 0)
            self.assert_parse_error("NOT", 3)

        def test_bad_field_path(self) -> None:
            self.assert_parse_error("a. == 1", 3)
            self.assert_parse_error(".a == 1", 0)
            self.assert_parse_error("a..b == 1", 2)

        def test_empty_parens(self) -> None:
            self.assert_parse_error("()", 1)

        def test_parse_error_is_filter_error(self) -> None:
            with self.assertRaises(FilterError):
                parse("")

        def test_lex_error_propagates_unwrapped(self) -> None:
            with self.assertRaises(LexError) as ctx:
                parse("x = 1")

            self.assertNotIsInstance(ctx.exception, ParseError)
            self.assertEqual(ctx.exception.position, 2)


class TestEvaluator(unittest.TestCase):
    class FieldResolution(unittest.TestCase):
        def test_top_level_field(self) -> None:
            self.assertTrue(evaluate(parse("a == 1"), {"a": 1}))
            self.assertFalse(evaluate(parse("a == 1"), {"a": 2}))

        def test_nested_field(self) -> None:
            record = {"user": {"address": {"city": "Paris"}}}

            self.assertTrue(evaluate(parse("user.address.city == 'Paris'"), record))
            self.assertFalse(evaluate(parse("user.address.city == 'Rome'"), record))

        def test_nested_field_through_any_mapping(self) -> None:
            record = OrderedDict(user=OrderedDict(age=30))

            self.assertTrue(evaluate(parse("user.age >= 30"), record))

        def test_missing_intermediate_key(self) -> None:
            record = {"user": {}}

            self.assertFalse(evaluate(parse("user.address.city == 'Paris'"), record))
            self.assertTrue(evaluate(parse("user.address.city != 'Paris'"), record))

        def test_traversing_non_mapping_is_missing(self) -> None:
            for record in [{"user": "text"}, {"user": [1, 2]}, {"user": None}, {"user": 5}]:
                with self.subTest(record=record):
                    self.assertFalse(evaluate(parse("user.name == null"), record))
                    self.assertTrue(evaluate(parse("user.name != null"), record))
                    self.assertFalse(evaluate(parse("user.name > 1"), record))

        def test_dict_value_compared_with_literal(self) -> None:
            self.assertFalse(evaluate(parse("a == 1"), {"a": {"b": 1}}))
            self.assertTrue(evaluate(parse("a != 1"), {"a": {"b": 1}}))

    class MissingVsNull(unittest.TestCase):
        def test_missing_equality_always_false(self) -> None:
            for literal in ["null", "1", "'a'", "true", "false", "0"]:
                with self.subTest(literal=literal):
                    self.assertFalse(evaluate(parse(f"x == {literal}"), {}))

        def test_missing_inequality_always_true(self) -> None:
            for literal in ["null", "1", "'a'", "true", "false", "0"]:
                with self.subTest(literal=literal):
                    self.assertTrue(evaluate(parse(f"x != {literal}"), {}))

        def test_present_none_vs_null(self) -> None:
            record = {"x": None}

            self.assertTrue(evaluate(parse("x == null"), record))
            self.assertFalse(evaluate(parse("x != null"), record))

        def test_present_none_vs_other_literal(self) -> None:
            record = {"x": None}

            self.assertFalse(evaluate(parse("x == 0"), record))
            self.assertFalse(evaluate(parse("x == false"), record))
            self.assertFalse(evaluate(parse("x == ''"), record))
            self.assertTrue(evaluate(parse("x != 0"), record))

        def test_present_value_vs_null(self) -> None:
            self.assertFalse(evaluate(parse("x == null"), {"x": 0}))
            self.assertTrue(evaluate(parse("x != null"), {"x": 0}))

        def test_missing_ordering_is_false_not_error(self) -> None:
            for op in ["<", "<=", ">", ">="]:
                with self.subTest(op=op):
                    self.assertFalse(evaluate(parse(f"x {op} 1"), {}))
                    self.assertFalse(evaluate(parse(f"x {op} null"), {}))
                    self.assertFalse(evaluate(parse(f"x {op} true"), {}))

        def test_missing_in_is_false(self) -> None:
            self.assertFalse(evaluate(parse("x in [null, 1]"), {}))
            self.assertFalse(evaluate(parse("x in []"), {}))

        def test_missing_contains_is_false(self) -> None:
            self.assertFalse(evaluate(parse("x contains 'a'"), {}))
            self.assertFalse(evaluate(parse("x contains 1"), {}))

        def test_not_of_missing_comparison(self) -> None:
            self.assertTrue(evaluate(parse("NOT x == null"), {}))
            self.assertFalse(evaluate(parse("NOT x == null"), {"x": None}))

    class StrictEquality(unittest.TestCase):
        def test_true_is_not_one(self) -> None:
            self.assertFalse(evaluate(parse("x == 1"), {"x": True}))
            self.assertTrue(evaluate(parse("x != 1"), {"x": True}))
            self.assertFalse(evaluate(parse("x == true"), {"x": 1}))
            self.assertTrue(evaluate(parse("x != true"), {"x": 1}))

        def test_false_is_not_zero(self) -> None:
            self.assertFalse(evaluate(parse("x == 0"), {"x": False}))
            self.assertTrue(evaluate(parse("x != 0"), {"x": False}))
            self.assertFalse(evaluate(parse("x == false"), {"x": 0}))
            self.assertFalse(evaluate(parse("x == false"), {"x": 0.0}))

        def test_true_is_not_one_point_zero(self) -> None:
            self.assertFalse(evaluate(parse("x == 1.0"), {"x": True}))
            self.assertFalse(evaluate(parse("x == true"), {"x": 1.0}))

        def test_int_equals_float(self) -> None:
            self.assertTrue(evaluate(parse("x == 1.0"), {"x": 1}))
            self.assertTrue(evaluate(parse("x == 1"), {"x": 1.0}))
            self.assertFalse(evaluate(parse("x != 1.0"), {"x": 1}))

        def test_bool_equals_bool(self) -> None:
            self.assertTrue(evaluate(parse("x == true"), {"x": True}))
            self.assertTrue(evaluate(parse("x == false"), {"x": False}))
            self.assertFalse(evaluate(parse("x == true"), {"x": False}))
            self.assertTrue(evaluate(parse("x != true"), {"x": False}))

        def test_string_equality(self) -> None:
            self.assertTrue(evaluate(parse("x == 'abc'"), {"x": "abc"}))
            self.assertFalse(evaluate(parse("x == 'ABC'"), {"x": "abc"}))
            self.assertFalse(evaluate(parse("x == '1'"), {"x": 1}))
            self.assertTrue(evaluate(parse("x != '1'"), {"x": 1}))

    class Ordering(unittest.TestCase):
        def test_numeric_ordering(self) -> None:
            record = {"n": 5}
            cases = [
                ("n < 6", True), ("n < 5", False),
                ("n <= 5", True), ("n <= 4", False),
                ("n > 4", True), ("n > 5", False),
                ("n >= 5", True), ("n >= 6", False),
                ("n > 4.5", True), ("n < 5.5", True),
                ("n > -1", True),
            ]

            for source, expected in cases:
                with self.subTest(source=source):
                    self.assertIs(evaluate(parse(source), record), expected)

        def test_float_field_ordering(self) -> None:
            self.assertTrue(evaluate(parse("n >= 2"), {"n": 2.0}))
            self.assertTrue(evaluate(parse("n < 0"), {"n": -0.5}))

        def test_string_ordering(self) -> None:
            record = {"s": "banana"}
            cases = [
                ("s > 'apple'", True), ("s < 'cherry'", True),
                ("s >= 'banana'", True), ("s <= 'banana'", True),
                ("s < 'apple'", False), ("s > 'cherry'", False),
                ("s < 'banana2'", True),
            ]

            for source, expected in cases:
                with self.subTest(source=source):
                    self.assertIs(evaluate(parse(source), record), expected)

        def test_invalid_ordering_types_raise(self) -> None:
            cases = [
                ("1", "5"),
                ("'a'", 5),
                ("1", None),
                ("null", 1),
                ("null", None),
                ("'a'", None),
                ("0", True),
                ("true", 0),
                ("false", True),
                ("1.5", False),
                ("'a'", True),
                ("1", [1]),
                ("1", {"a": 1}),
                ("'a'", ["a"]),
            ]

            for literal, value in cases:
                for op in ["<", "<=", ">", ">="]:
                    source = f"x {op} {literal}"
                    with self.subTest(source=source, value=value):
                        with self.assertRaises(EvalError):
                            evaluate(parse(source), {"x": value})

        def test_eval_error_is_filter_error(self) -> None:
            with self.assertRaises(FilterError):
                evaluate(parse("x > 1"), {"x": None})

    class Membership(unittest.TestCase):
        def test_in_basic(self) -> None:
            self.assertTrue(evaluate(parse("x in [1, 2, 3]"), {"x": 2}))
            self.assertFalse(evaluate(parse("x in [1, 2, 3]"), {"x": 4}))
            self.assertTrue(evaluate(parse("x in ['a', 'b']"), {"x": "b"}))

        def test_in_empty_list_false(self) -> None:
            self.assertFalse(evaluate(parse("x in []"), {"x": 1}))

        def test_in_strict_bool_vs_int(self) -> None:
            self.assertFalse(evaluate(parse("x in [1, 2]"), {"x": True}))
            self.assertFalse(evaluate(parse("x in [0]"), {"x": False}))
            self.assertFalse(evaluate(parse("x in [true]"), {"x": 1}))
            self.assertFalse(evaluate(parse("x in [false]"), {"x": 0}))
            self.assertTrue(evaluate(parse("x in [1, true]"), {"x": True}))

        def test_in_int_float_numeric_equality(self) -> None:
            self.assertTrue(evaluate(parse("x in [1.0]"), {"x": 1}))
            self.assertTrue(evaluate(parse("x in [2]"), {"x": 2.0}))

        def test_in_null(self) -> None:
            self.assertTrue(evaluate(parse("x in [null]"), {"x": None}))
            self.assertFalse(evaluate(parse("x in [0, false, '']"), {"x": None}))

        def test_in_mixed_types_no_error(self) -> None:
            self.assertFalse(evaluate(parse("x in ['1', true]"), {"x": 1}))
            self.assertFalse(evaluate(parse("x in [1]"), {"x": [1]}))

    class Containment(unittest.TestCase):
        def test_string_contains_substring(self) -> None:
            self.assertTrue(evaluate(parse("s contains 'ell'"), {"s": "hello"}))
            self.assertFalse(evaluate(parse("s contains 'xyz'"), {"s": "hello"}))
            self.assertTrue(evaluate(parse("s contains ''"), {"s": "hello"}))
            self.assertFalse(evaluate(parse("s contains 'H'"), {"s": "hello"}))

        def test_string_contains_non_string_raises(self) -> None:
            for literal in ["1", "1.5", "true", "null"]:
                with self.subTest(literal=literal):
                    with self.assertRaises(EvalError):
                        evaluate(parse(f"s contains {literal}"), {"s": "1 true null"})

        def test_list_contains(self) -> None:
            record = {"tags": ["a", "b", 3, None]}

            self.assertTrue(evaluate(parse("tags contains 'a'"), record))
            self.assertTrue(evaluate(parse("tags contains 3"), record))
            self.assertTrue(evaluate(parse("tags contains 3.0"), record))
            self.assertTrue(evaluate(parse("tags contains null"), record))
            self.assertFalse(evaluate(parse("tags contains 'c'"), record))

        def test_tuple_contains(self) -> None:
            record = {"tags": ("x", 1.5)}

            self.assertTrue(evaluate(parse("tags contains 'x'"), record))
            self.assertTrue(evaluate(parse("tags contains 1.5"), record))
            self.assertFalse(evaluate(parse("tags contains 'y'"), record))

        def test_empty_list_contains_false(self) -> None:
            self.assertFalse(evaluate(parse("tags contains 'a'"), {"tags": []}))

        def test_list_contains_strict_bool(self) -> None:
            self.assertFalse(evaluate(parse("xs contains 1"), {"xs": [True]}))
            self.assertFalse(evaluate(parse("xs contains true"), {"xs": [1]}))
            self.assertFalse(evaluate(parse("xs contains 0"), {"xs": [False]}))
            self.assertFalse(evaluate(parse("xs contains false"), {"xs": [0, 0.0]}))
            self.assertTrue(evaluate(parse("xs contains true"), {"xs": [1, True]}))

        def test_list_contains_no_substring_match(self) -> None:
            self.assertFalse(evaluate(parse("xs contains 'a'"), {"xs": ["abc"]}))

        def test_invalid_field_types_raise(self) -> None:
            for value in [1, 1.5, True, False, None, {"a": 1}, {"a"}]:
                with self.subTest(value=value):
                    with self.assertRaises(EvalError):
                        evaluate(parse("x contains 'a'"), {"x": value})

    class BooleanLogic(unittest.TestCase):
        def test_not(self) -> None:
            self.assertFalse(evaluate(parse("NOT x == 1"), {"x": 1}))
            self.assertTrue(evaluate(parse("NOT x == 1"), {"x": 2}))
            self.assertTrue(evaluate(parse("NOT NOT x == 1"), {"x": 1}))

        def test_and_truth_table(self) -> None:
            for a, b in [(1, 1), (1, 0), (0, 1), (0, 0)]:
                with self.subTest(a=a, b=b):
                    self.assertIs(evaluate(parse("a == 1 AND b == 1"), {"a": a, "b": b}), a == 1 and b == 1)

        def test_or_truth_table(self) -> None:
            for a, b in [(1, 1), (1, 0), (0, 1), (0, 0)]:
                with self.subTest(a=a, b=b):
                    self.assertIs(evaluate(parse("a == 1 OR b == 1"), {"a": a, "b": b}), a == 1 or b == 1)

        def test_returns_bool(self) -> None:
            for source in ["a == 1", "a in [1]", "s contains 'x'", "a > 0", "NOT a == 1",
                           "a == 1 AND a == 1", "a == 2 OR a == 1"]:
                with self.subTest(source=source):
                    self.assertIs(type(evaluate(parse(source), {"a": 1, "s": "x"})), bool)

        def test_and_short_circuits_rhs_error(self) -> None:
            record = {"a": 0, "x": None}

            self.assertFalse(evaluate(parse("a == 1 AND x > 1"), record))

        def test_and_evaluates_rhs_when_lhs_true(self) -> None:
            record = {"a": 1, "x": None}

            with self.assertRaises(EvalError):
                evaluate(parse("a == 1 AND x > 1"), record)

        def test_or_short_circuits_rhs_error(self) -> None:
            record = {"a": 1, "x": None}

            self.assertTrue(evaluate(parse("a == 1 OR x > 1"), record))

        def test_or_evaluates_rhs_when_lhs_false(self) -> None:
            record = {"a": 0, "x": None}

            with self.assertRaises(EvalError):
                evaluate(parse("a == 1 OR x > 1"), record)

        def test_short_circuit_through_chains(self) -> None:
            record = {"a": 1, "x": True}

            self.assertTrue(evaluate(parse("a == 1 OR x > 1 OR x contains 'a'"), record))
            self.assertFalse(evaluate(parse("a == 2 AND x > 1 AND x contains 'a'"), record))
            self.assertFalse(evaluate(parse("NOT a == 1 AND (x > 1 OR x contains 'a')"), record))

        def test_evaluate_hand_built_ast(self) -> None:
            expr = BinaryExpr(
                "OR",
                UnaryExpr("NOT", _cmp("a.b", "==", None)),
                _cmp("c", "in", [1, 2]),
            )

            self.assertTrue(evaluate(expr, {"a": {"b": 1}}))
            self.assertFalse(evaluate(expr, {"a": {"b": None}}))
            self.assertTrue(evaluate(expr, {"a": {"b": None}, "c": 2}))


class TestCompiledFilter(unittest.TestCase):
    def test_compile_filter_returns_compiled_filter(self) -> None:
        source = "age >= 18 AND country in ['FR', 'DE']"

        compiled = compile_filter(source)

        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, source)
        self.assertEqual(compiled.ast, parse(source))

    def test_compiled_filter_is_frozen(self) -> None:
        compiled = compile_filter("a == 1")

        with self.assertRaises(dataclasses.FrozenInstanceError):
            compiled.source = "b == 2"  # type: ignore[misc]

    def test_compile_filter_raises_on_bad_source(self) -> None:
        with self.assertRaises(ParseError):
            compile_filter("a ==")
        with self.assertRaises(LexError):
            compile_filter("a = 1")

    def test_matches(self) -> None:
        compiled = compile_filter("age >= 18 AND country in ['FR', 'DE']")

        self.assertTrue(compiled.matches({"age": 30, "country": "FR"}))
        self.assertFalse(compiled.matches({"age": 10, "country": "FR"}))
        self.assertFalse(compiled.matches({"age": 30, "country": "US"}))
        self.assertFalse(compiled.matches({"country": "FR"}))

    def test_matches_propagates_eval_error(self) -> None:
        compiled = compile_filter("age >= 18")

        with self.assertRaises(EvalError):
            compiled.matches({"age": "old"})

    def test_filter_records_preserves_order_and_identity(self) -> None:
        records = [
            {"name": "a", "tags": ["x", "y"]},
            {"name": "b", "tags": ["y"]},
            {"name": "c", "tags": ("x",)},
            {"name": "d"},
        ]
        compiled = compile_filter("tags contains 'x'")

        result = compiled.filter_records(records)

        self.assertIsInstance(result, list)
        self.assertEqual([r["name"] for r in result], ["a", "c"])
        self.assertIs(result[0], records[0])
        self.assertIs(result[1], records[2])

    def test_filter_records_accepts_any_iterable(self) -> None:
        compiled = compile_filter("n > 1")

        result = compiled.filter_records({"n": n} for n in range(4))

        self.assertEqual(result, [{"n": 2}, {"n": 3}])

    def test_filter_records_empty(self) -> None:
        self.assertEqual(compile_filter("n > 1").filter_records([]), [])

    def test_compiled_filter_constructed_directly(self) -> None:
        compiled = CompiledFilter(source="x == 1", ast=parse("x == 1"))

        self.assertTrue(compiled.matches({"x": 1.0}))
        self.assertFalse(compiled.matches({"x": True}))


def load_tests(loader: unittest.TestLoader, tests: unittest.TestSuite, pattern: str | None) -> unittest.TestSuite:
    suite = unittest.TestSuite()
    top_level = [TestPublicApi, TestErrors, TestLexer, TestParser, TestEvaluator, TestCompiledFilter]

    for cls in top_level:
        suite.addTests(loader.loadTestsFromTestCase(cls))
        for name in vars(cls):
            inner = getattr(cls, name)
            if isinstance(inner, type) and issubclass(inner, unittest.TestCase):
                suite.addTests(loader.loadTestsFromTestCase(inner))

    return suite


if __name__ == "__main__":
    unittest.main()
