"""Unit tests for the filter_dsl package, organized by component and behavior."""

import dataclasses
import types
import unittest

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


def cmp(path: str, operator: str, value: object) -> ComparisonExpr:
    """Build a ComparisonExpr with a scalar Literal RHS."""
    return ComparisonExpr(FieldRef(tuple(path.split("."))), operator, Literal(value))


def types_of(source: str) -> list[TokenType]:
    return [token.type for token in tokenize(source)]


def run(source: str, record: dict) -> bool:
    return evaluate(parse(source), record)


# ---------------------------------------------------------------------------
# Errors and package surface
# ---------------------------------------------------------------------------


class TestErrors(unittest.TestCase):
    def test_hierarchy(self) -> None:
        for cls in (LexError, ParseError, EvalError):
            with self.subTest(cls=cls.__name__):
                self.assertTrue(issubclass(cls, FilterError))
        self.assertTrue(issubclass(FilterError, Exception))

    def test_lex_error_attributes(self) -> None:
        error = LexError("bad", 3)
        self.assertEqual(error.message, "bad")
        self.assertEqual(error.position, 3)

    def test_parse_error_attributes(self) -> None:
        error = ParseError("bad", 7)
        self.assertEqual(error.message, "bad")
        self.assertEqual(error.position, 7)

    def test_eval_error_attributes(self) -> None:
        error = EvalError("bad")
        self.assertEqual(error.message, "bad")


class TestPackageExports(unittest.TestCase):
    def test_all_lists_public_symbols(self) -> None:
        expected = {
            "FilterError", "LexError", "ParseError", "EvalError",
            "TokenType", "Token", "tokenize",
            "FieldRef", "Literal", "ListLiteral", "ComparisonExpr", "UnaryExpr", "BinaryExpr", "Expr",
            "parse", "evaluate", "CompiledFilter", "compile_filter",
        }
        self.assertTrue(expected.issubset(set(filter_dsl.__all__)))
        for name in expected:
            with self.subTest(name=name):
                self.assertTrue(hasattr(filter_dsl, name))


# ---------------------------------------------------------------------------
# Lexer
# ---------------------------------------------------------------------------


class TestLexerTokenTypes(unittest.TestCase):
    def test_empty_source_yields_only_eof(self) -> None:
        self.assertEqual(tokenize(""), [Token(TokenType.EOF, "", 0)])

    def test_eof_position_is_source_length(self) -> None:
        source = "x == 1   "
        tokens = tokenize(source)
        self.assertEqual(tokens[-1], Token(TokenType.EOF, "", len(source)))

    def test_punctuation(self) -> None:
        self.assertEqual(
            types_of("()[],."),
            [
                TokenType.LPAREN, TokenType.RPAREN, TokenType.LBRACKET, TokenType.RBRACKET,
                TokenType.COMMA, TokenType.DOT, TokenType.EOF,
            ],
        )

    def test_comparison_operators(self) -> None:
        tokens = tokenize("== != <= >= < >")
        self.assertEqual(
            [(token.type, token.value, token.position) for token in tokens[:-1]],
            [
                (TokenType.EQ, "==", 0),
                (TokenType.NEQ, "!=", 3),
                (TokenType.LTE, "<=", 6),
                (TokenType.GTE, ">=", 9),
                (TokenType.LT, "<", 12),
                (TokenType.GT, ">", 14),
            ],
        )

    def test_operators_without_spaces(self) -> None:
        self.assertEqual(
            types_of("a<=1"),
            [TokenType.IDENT, TokenType.LTE, TokenType.NUMBER, TokenType.EOF],
        )
        self.assertEqual(
            types_of("a<1"),
            [TokenType.IDENT, TokenType.LT, TokenType.NUMBER, TokenType.EOF],
        )

    def test_full_expression_tokens(self) -> None:
        tokens = tokenize('user.age >= 18 AND tags IN ["a", null]')
        self.assertEqual(
            [(token.type, token.value, token.position) for token in tokens],
            [
                (TokenType.IDENT, "user", 0),
                (TokenType.DOT, ".", 4),
                (TokenType.IDENT, "age", 5),
                (TokenType.GTE, ">=", 9),
                (TokenType.NUMBER, "18", 12),
                (TokenType.AND, "AND", 15),
                (TokenType.IDENT, "tags", 19),
                (TokenType.IN, "IN", 24),
                (TokenType.LBRACKET, "[", 27),
                (TokenType.STRING, "a", 28),
                (TokenType.COMMA, ",", 31),
                (TokenType.NULL, "null", 33),
                (TokenType.RBRACKET, "]", 37),
                (TokenType.EOF, "", 38),
            ],
        )

    def test_whitespace_is_skipped(self) -> None:
        tokens = tokenize(" \t\r\nx\n==\t1 ")
        self.assertEqual(
            [(token.type, token.position) for token in tokens],
            [
                (TokenType.IDENT, 4),
                (TokenType.EQ, 6),
                (TokenType.NUMBER, 9),
                (TokenType.EOF, 11),
            ],
        )


class TestLexerIdentifiers(unittest.TestCase):
    def test_identifier_forms(self) -> None:
        for source in ("x", "_", "_private", "abc123", "A_b_9", "camelCase"):
            with self.subTest(source=source):
                tokens = tokenize(source)
                self.assertEqual(tokens[0], Token(TokenType.IDENT, source, 0))
                self.assertEqual(tokens[1].type, TokenType.EOF)

    def test_keyword_prefix_is_identifier(self) -> None:
        for source in ("android", "order", "nothing", "inside", "contains_x", "trueish", "nullable", "OR_"):
            with self.subTest(source=source):
                self.assertEqual(tokenize(source)[0], Token(TokenType.IDENT, source, 0))

    def test_dotted_path(self) -> None:
        self.assertEqual(
            types_of("a.b.c"),
            [TokenType.IDENT, TokenType.DOT, TokenType.IDENT, TokenType.DOT, TokenType.IDENT, TokenType.EOF],
        )


class TestLexerKeywords(unittest.TestCase):
    def test_logical_keywords_case_insensitive(self) -> None:
        cases = {
            TokenType.AND: ("AND", "and", "And", "aNd"),
            TokenType.OR: ("OR", "or", "Or", "oR"),
            TokenType.NOT: ("NOT", "not", "Not"),
            TokenType.IN: ("IN", "in", "In"),
            TokenType.CONTAINS: ("CONTAINS", "contains", "Contains", "cOnTaInS"),
        }
        for expected, spellings in cases.items():
            for source in spellings:
                with self.subTest(source=source):
                    token = tokenize(source)[0]
                    self.assertEqual(token.type, expected)
                    self.assertEqual(token.position, 0)

    def test_bool_literals_are_normalized(self) -> None:
        for source, value in (("true", "true"), ("TRUE", "true"), ("True", "true"),
                              ("false", "false"), ("FALSE", "false"), ("False", "false")):
            with self.subTest(source=source):
                self.assertEqual(tokenize(source)[0], Token(TokenType.BOOL, value, 0))

    def test_null_literal_is_normalized(self) -> None:
        for source in ("null", "NULL", "Null"):
            with self.subTest(source=source):
                self.assertEqual(tokenize(source)[0], Token(TokenType.NULL, "null", 0))


class TestLexerStrings(unittest.TestCase):
    def test_double_and_single_quoted(self) -> None:
        self.assertEqual(tokenize('"hello"')[0], Token(TokenType.STRING, "hello", 0))
        self.assertEqual(tokenize("'hello'")[0], Token(TokenType.STRING, "hello", 0))

    def test_empty_string(self) -> None:
        self.assertEqual(tokenize('""')[0], Token(TokenType.STRING, "", 0))
        self.assertEqual(tokenize("''")[0], Token(TokenType.STRING, "", 0))

    def test_position_is_opening_quote(self) -> None:
        tokens = tokenize('name == "Bob"')
        self.assertEqual(tokens[2], Token(TokenType.STRING, "Bob", 8))
        self.assertEqual(tokens[3], Token(TokenType.EOF, "", 13))

    def test_other_quote_kind_inside_needs_no_escape(self) -> None:
        self.assertEqual(tokenize("'say \"hi\"'")[0].value, 'say "hi"')
        self.assertEqual(tokenize('"it\'s"')[0].value, "it's")

    def test_keywords_and_symbols_inside_string_are_literal(self) -> None:
        self.assertEqual(tokenize('"a AND (b) == 1"')[0].value, "a AND (b) == 1")

    def test_escape_sequences(self) -> None:
        cases = [
            (r'"a\\b"', "a\\b"),
            (r'"a\"b"', 'a"b'),
            (r'"a\'b"', "a'b"),
            (r"'a\'b'", "a'b"),
            (r"'a\"b'", 'a"b'),
            (r'"a\nb"', "a\nb"),
            (r'"a\tb"', "a\tb"),
            (r'"\\\"\'\n\t"', "\\\"'\n\t"),
        ]
        for source, value in cases:
            with self.subTest(source=source):
                tokens = tokenize(source)
                self.assertEqual(tokens[0], Token(TokenType.STRING, value, 0))
                self.assertEqual(tokens[1], Token(TokenType.EOF, "", len(source)))

    def test_raw_whitespace_kept_inside_string(self) -> None:
        self.assertEqual(tokenize('" a\tb "')[0].value, " a\tb ")


class TestLexerNumbers(unittest.TestCase):
    def test_number_forms(self) -> None:
        for source in ("0", "42", "-7", "3.14", "-0.5", "100.25", "-12"):
            with self.subTest(source=source):
                tokens = tokenize(source)
                self.assertEqual(tokens[0], Token(TokenType.NUMBER, source, 0))
                self.assertEqual(tokens[1], Token(TokenType.EOF, "", len(source)))

    def test_negative_number_after_operator(self) -> None:
        tokens = tokenize("x==-7")
        self.assertEqual(tokens[2], Token(TokenType.NUMBER, "-7", 3))

    def test_number_followed_by_punctuation(self) -> None:
        self.assertEqual(
            types_of("[1,2.5]"),
            [TokenType.LBRACKET, TokenType.NUMBER, TokenType.COMMA, TokenType.NUMBER,
             TokenType.RBRACKET, TokenType.EOF],
        )


class TestLexerErrors(unittest.TestCase):
    def assertLexError(self, source: str, position: int) -> None:
        with self.assertRaises(LexError) as ctx:
            tokenize(source)
        self.assertEqual(ctx.exception.position, position)
        self.assertIsInstance(ctx.exception.message, str)

    def test_unterminated_string_reports_opening_quote(self) -> None:
        self.assertLexError('"abc', 0)
        self.assertLexError("'abc", 0)
        self.assertLexError('x == "abc', 5)
        self.assertLexError("x == 'abc\"", 5)
        self.assertLexError('"', 0)

    def test_escaped_closing_quote_leaves_string_unterminated(self) -> None:
        self.assertLexError(r'x == "abc\"', 5)

    def test_invalid_escape_reports_backslash(self) -> None:
        self.assertLexError(r'"a\qb"', 2)
        self.assertLexError(r'x == "ab\x"', 8)
        self.assertLexError(r"'\r'", 1)
        self.assertLexError(r'"\0"', 1)

    def test_lone_equals(self) -> None:
        self.assertLexError("=", 0)
        self.assertLexError("x = 1", 2)

    def test_lone_bang(self) -> None:
        self.assertLexError("!", 0)
        self.assertLexError("x ! 1", 2)
        self.assertLexError("NOT !x", 4)

    def test_lone_minus(self) -> None:
        self.assertLexError("-", 0)
        self.assertLexError("x == -", 5)
        self.assertLexError("x == - 1", 5)
        self.assertLexError("x == -a", 5)

    def test_trailing_dot_reports_dot(self) -> None:
        self.assertLexError("3.", 1)
        self.assertLexError("x == 3.", 6)
        self.assertLexError("x == -3.x", 7)

    def test_unexpected_characters(self) -> None:
        for source, position in (("@", 0), ("x == 1 @", 7), ("x # 1", 2), ("a$b", 1),
                                 ("x == 1 & y == 2", 7), ("x == 1 | y == 2", 7),
                                 ("x == {}", 5), ("x == é", 5), ("é", 0)):
            with self.subTest(source=source):
                self.assertLexError(source, position)

    def test_error_is_filter_error(self) -> None:
        with self.assertRaises(FilterError):
            tokenize("@")


# ---------------------------------------------------------------------------
# AST nodes
# ---------------------------------------------------------------------------


class TestAstNodes(unittest.TestCase):
    def test_nodes_are_frozen(self) -> None:
        nodes = [
            (FieldRef(("a",)), "path", ("b",)),
            (Literal(1), "value", 2),
            (ListLiteral(()), "items", (Literal(1),)),
            (cmp("a", "==", 1), "operator", "!="),
            (UnaryExpr("NOT", cmp("a", "==", 1)), "operator", "X"),
            (BinaryExpr("AND", cmp("a", "==", 1), cmp("b", "==", 2)), "operator", "OR"),
            (Token(TokenType.EOF, "", 0), "position", 1),
        ]
        for node, field, value in nodes:
            with self.subTest(node=type(node).__name__):
                with self.assertRaises(dataclasses.FrozenInstanceError):
                    setattr(node, field, value)

    def test_nodes_compare_by_value(self) -> None:
        self.assertEqual(cmp("a.b", "==", "x"), cmp("a.b", "==", "x"))
        self.assertEqual(hash(cmp("a.b", "==", "x")), hash(cmp("a.b", "==", "x")))


# ---------------------------------------------------------------------------
# Parser
# ---------------------------------------------------------------------------


class TestParserComparisons(unittest.TestCase):
    def test_each_comparison_operator(self) -> None:
        for symbol in ("==", "!=", "<", "<=", ">", ">="):
            with self.subTest(operator=symbol):
                self.assertEqual(parse(f"x {symbol} 1"), cmp("x", symbol, 1))

    def test_contains_operator_is_lowercased(self) -> None:
        for spelling in ("contains", "CONTAINS", "Contains"):
            with self.subTest(spelling=spelling):
                self.assertEqual(parse(f'tags {spelling} "a"'), cmp("tags", "contains", "a"))

    def test_in_operator_is_lowercased(self) -> None:
        for spelling in ("in", "IN", "In"):
            with self.subTest(spelling=spelling):
                expr = parse(f"x {spelling} [1]")
                self.assertEqual(expr, ComparisonExpr(FieldRef(("x",)), "in", ListLiteral((Literal(1),))))

    def test_dotted_field_path(self) -> None:
        expr = parse('user.address.city == "Paris"')
        self.assertEqual(expr.field, FieldRef(("user", "address", "city")))

    def test_single_segment_field_path(self) -> None:
        self.assertEqual(parse("x == 1").field, FieldRef(("x",)))


class TestParserLiterals(unittest.TestCase):
    def assertLiteral(self, source: str, value: object) -> None:
        literal = parse(source).value
        self.assertIsInstance(literal, Literal)
        self.assertEqual(literal.value, value)
        self.assertIs(type(literal.value), type(value))

    def test_integer_literals(self) -> None:
        self.assertLiteral("x == 42", 42)
        self.assertLiteral("x == -7", -7)
        self.assertLiteral("x == 0", 0)

    def test_float_literals(self) -> None:
        self.assertLiteral("x == 3.14", 3.14)
        self.assertLiteral("x == -0.5", -0.5)
        self.assertLiteral("x == 1.0", 1.0)

    def test_string_literals(self) -> None:
        self.assertLiteral('x == "a\\nb"', "a\nb")
        self.assertLiteral("x == 'b'", "b")

    def test_bool_literals(self) -> None:
        self.assertLiteral("x == true", True)
        self.assertLiteral("x == FALSE", False)

    def test_null_literal(self) -> None:
        self.assertLiteral("x == null", None)

    def test_empty_list(self) -> None:
        self.assertEqual(parse("x in []").value, ListLiteral(()))

    def test_non_empty_list(self) -> None:
        items = parse('x in [1, 2.5, "a", true, null, -3]').value.items
        self.assertEqual([item.value for item in items], [1, 2.5, "a", True, None, -3])
        self.assertEqual([type(item.value) for item in items], [int, float, str, bool, type(None), int])
        self.assertIsInstance(parse("x in [1]").value.items, tuple)

    def test_single_item_list(self) -> None:
        self.assertEqual(parse("x in ['only']").value, ListLiteral((Literal("only"),)))


class TestParserBooleanStructure(unittest.TestCase):
    a = cmp("a", "==", 1)
    b = cmp("b", "==", 2)
    c = cmp("c", "==", 3)

    def test_and_binds_tighter_than_or(self) -> None:
        self.assertEqual(
            parse("a == 1 OR b == 2 AND c == 3"),
            BinaryExpr("OR", self.a, BinaryExpr("AND", self.b, self.c)),
        )
        self.assertEqual(
            parse("a == 1 AND b == 2 OR c == 3"),
            BinaryExpr("OR", BinaryExpr("AND", self.a, self.b), self.c),
        )

    def test_not_binds_tighter_than_and(self) -> None:
        self.assertEqual(
            parse("NOT a == 1 AND b == 2"),
            BinaryExpr("AND", UnaryExpr("NOT", self.a), self.b),
        )
        self.assertEqual(
            parse("a == 1 AND NOT b == 2"),
            BinaryExpr("AND", self.a, UnaryExpr("NOT", self.b)),
        )

    def test_not_binds_tighter_than_or(self) -> None:
        self.assertEqual(
            parse("NOT a == 1 OR b == 2"),
            BinaryExpr("OR", UnaryExpr("NOT", self.a), self.b),
        )

    def test_and_is_left_associative(self) -> None:
        self.assertEqual(
            parse("a == 1 AND b == 2 AND c == 3"),
            BinaryExpr("AND", BinaryExpr("AND", self.a, self.b), self.c),
        )

    def test_or_is_left_associative(self) -> None:
        self.assertEqual(
            parse("a == 1 OR b == 2 OR c == 3"),
            BinaryExpr("OR", BinaryExpr("OR", self.a, self.b), self.c),
        )

    def test_parentheses_override_precedence(self) -> None:
        self.assertEqual(
            parse("(a == 1 OR b == 2) AND c == 3"),
            BinaryExpr("AND", BinaryExpr("OR", self.a, self.b), self.c),
        )
        self.assertEqual(
            parse("a == 1 AND (b == 2 AND c == 3)"),
            BinaryExpr("AND", self.a, BinaryExpr("AND", self.b, self.c)),
        )

    def test_not_applies_to_parenthesized_group(self) -> None:
        self.assertEqual(
            parse("NOT (a == 1 OR b == 2)"),
            UnaryExpr("NOT", BinaryExpr("OR", self.a, self.b)),
        )

    def test_nested_parentheses(self) -> None:
        self.assertEqual(parse("((a == 1))"), self.a)
        self.assertEqual(
            parse("((a == 1 OR (b == 2)) AND (((c == 3))))"),
            BinaryExpr("AND", BinaryExpr("OR", self.a, self.b), self.c),
        )

    def test_chained_not(self) -> None:
        self.assertEqual(parse("NOT NOT a == 1"), UnaryExpr("NOT", UnaryExpr("NOT", self.a)))
        self.assertEqual(
            parse("NOT NOT NOT a == 1"),
            UnaryExpr("NOT", UnaryExpr("NOT", UnaryExpr("NOT", self.a))),
        )

    def test_keyword_operators_are_uppercased(self) -> None:
        self.assertEqual(
            parse("not a == 1 and b == 2 or c == 3"),
            BinaryExpr("OR", BinaryExpr("AND", UnaryExpr("NOT", self.a), self.b), self.c),
        )


class TestParserErrors(unittest.TestCase):
    def assertParseError(self, source: str, position: int) -> None:
        with self.assertRaises(ParseError) as ctx:
            parse(source)
        self.assertEqual(ctx.exception.position, position)
        self.assertIsInstance(ctx.exception.message, str)

    def test_empty_input(self) -> None:
        self.assertParseError("", 0)

    def test_whitespace_only_input_reports_eof(self) -> None:
        self.assertParseError("   ", 3)

    def test_missing_rhs(self) -> None:
        self.assertParseError("x ==", 4)
        self.assertParseError("x == ", 5)
        self.assertParseError("x in", 4)
        self.assertParseError("x == ) ", 5)

    def test_missing_operator(self) -> None:
        self.assertParseError("x", 1)
        self.assertParseError("x 1", 2)
        self.assertParseError('x "a"', 2)

    def test_missing_field(self) -> None:
        self.assertParseError("== 1", 0)
        self.assertParseError("1 == 1", 0)
        self.assertParseError('"x" == 1', 0)

    def test_identifier_is_not_a_value(self) -> None:
        self.assertParseError("x == y", 5)

    def test_list_rhs_for_scalar_operators(self) -> None:
        self.assertParseError("x == [1]", 5)
        self.assertParseError("x != []", 5)
        self.assertParseError("x < [1]", 4)
        self.assertParseError("x contains [1]", 11)

    def test_scalar_rhs_for_in(self) -> None:
        self.assertParseError("x in 1", 5)
        self.assertParseError('x in "a"', 5)
        self.assertParseError("x in null", 5)

    def test_trailing_comma_in_list(self) -> None:
        self.assertParseError("x in [1,]", 8)
        self.assertParseError("x in [1, 2, ]", 12)

    def test_malformed_list_items(self) -> None:
        self.assertParseError("x in [,]", 6)
        self.assertParseError("x in [1 2]", 8)
        self.assertParseError("x in [y]", 6)
        self.assertParseError("x in [[1]]", 6)

    def test_unclosed_bracket(self) -> None:
        self.assertParseError("x in [1, 2", 10)
        self.assertParseError("x in [", 6)

    def test_unclosed_paren(self) -> None:
        self.assertParseError("(x == 1", 7)
        self.assertParseError("((x == 1)", 9)

    def test_empty_parens(self) -> None:
        self.assertParseError("()", 1)

    def test_trailing_tokens(self) -> None:
        self.assertParseError("x == 1 y", 7)
        self.assertParseError("x == 1)", 6)
        self.assertParseError("x == 1 2", 7)
        self.assertParseError("(x == 1) (y == 2)", 9)

    def test_dangling_boolean_operators(self) -> None:
        self.assertParseError("x == 1 AND", 10)
        self.assertParseError("x == 1 OR", 9)
        self.assertParseError("NOT", 3)
        self.assertParseError("AND x == 1", 0)
        self.assertParseError("x == 1 AND OR y == 2", 11)

    def test_bad_field_path(self) -> None:
        self.assertParseError("x. == 1", 3)
        self.assertParseError("x..y == 1", 2)
        self.assertParseError(".x == 1", 0)

    def test_lex_error_propagates_through_parse(self) -> None:
        with self.assertRaises(LexError) as ctx:
            parse("x = 1")
        self.assertEqual(ctx.exception.position, 2)

    def test_parse_error_is_filter_error(self) -> None:
        with self.assertRaises(FilterError):
            parse("")


# ---------------------------------------------------------------------------
# Evaluator
# ---------------------------------------------------------------------------


class TestEvaluatorFieldResolution(unittest.TestCase):
    record = {"user": {"address": {"city": "Paris"}, "name": "Ann"}, "flat": "str", "n": None}

    def test_top_level_field(self) -> None:
        self.assertIs(run('flat == "str"', self.record), True)

    def test_nested_field(self) -> None:
        self.assertIs(run('user.address.city == "Paris"', self.record), True)
        self.assertIs(run('user.name == "Ann"', self.record), True)

    def test_missing_nested_key(self) -> None:
        self.assertIs(run('user.address.zip == "1"', self.record), False)
        self.assertIs(run('user.address.zip != "1"', self.record), True)

    def test_path_through_non_mapping_is_missing(self) -> None:
        self.assertIs(run('flat.x == "s"', self.record), False)
        self.assertIs(run("flat.x != null", self.record), True)
        self.assertIs(run("n.x == null", self.record), False)
        self.assertIs(run("n.x != null", {"n": [1]}), True)

    def test_non_dict_mapping_is_traversed(self) -> None:
        record = types.MappingProxyType({"a": types.MappingProxyType({"b": 5})})
        self.assertIs(evaluate(parse("a.b == 5"), record), True)

    def test_field_resolving_to_mapping_compared_with_literal(self) -> None:
        self.assertIs(run('user == "x"', self.record), False)
        self.assertIs(run('user != "x"', self.record), True)


class TestEvaluatorMissingVsNull(unittest.TestCase):
    def test_missing_field_equality(self) -> None:
        self.assertIs(run("x == null", {}), False)
        self.assertIs(run("x == 1", {}), False)
        self.assertIs(run('x == "a"', {}), False)

    def test_missing_field_inequality(self) -> None:
        self.assertIs(run("x != null", {}), True)
        self.assertIs(run("x != 1", {}), True)

    def test_none_field_equality(self) -> None:
        self.assertIs(run("x == null", {"x": None}), True)
        self.assertIs(run("x != null", {"x": None}), False)
        self.assertIs(run("x == 0", {"x": None}), False)
        self.assertIs(run('x != ""', {"x": None}), True)

    def test_non_null_value_vs_null(self) -> None:
        self.assertIs(run("x == null", {"x": 0}), False)
        self.assertIs(run("x != null", {"x": False}), True)

    def test_missing_field_is_false_for_other_operators(self) -> None:
        for source in ("x < 1", "x <= 1", "x > 1", "x >= 1", 'x < "a"', "x in [null]",
                       "x in []", 'x contains "a"', "x contains 1", "x < null"):
            with self.subTest(source=source):
                self.assertIs(run(source, {}), False)


class TestEvaluatorStrictEquality(unittest.TestCase):
    def test_bool_never_equals_number(self) -> None:
        cases = [
            ("x == 1", True), ("x == 1.0", True), ("x == 0", False), ("x == 0.0", False),
        ]
        for source, value in cases:
            with self.subTest(source=source, value=value):
                self.assertIs(run(source, {"x": value}), False)
                self.assertIs(run(source.replace("==", "!="), {"x": value}), True)

    def test_number_never_equals_bool(self) -> None:
        cases = [("x == true", 1), ("x == true", 1.0), ("x == false", 0), ("x == false", 0.0)]
        for source, value in cases:
            with self.subTest(source=source, value=value):
                self.assertIs(run(source, {"x": value}), False)
                self.assertIs(run(source.replace("==", "!="), {"x": value}), True)

    def test_int_equals_float(self) -> None:
        self.assertIs(run("x == 1.0", {"x": 1}), True)
        self.assertIs(run("x == 1", {"x": 1.0}), True)
        self.assertIs(run("x != 1.0", {"x": 1}), False)

    def test_same_type_equality(self) -> None:
        self.assertIs(run("x == true", {"x": True}), True)
        self.assertIs(run("x == false", {"x": False}), True)
        self.assertIs(run("x != true", {"x": False}), True)
        self.assertIs(run('x == "a"', {"x": "a"}), True)
        self.assertIs(run('x == "a"', {"x": "A"}), False)
        self.assertIs(run("x == -7", {"x": -7}), True)

    def test_cross_type_equality_is_false_not_error(self) -> None:
        self.assertIs(run('x == "1"', {"x": 1}), False)
        self.assertIs(run('x != "1"', {"x": 1}), True)
        self.assertIs(run("x == 1", {"x": [1]}), False)


class TestEvaluatorOrdering(unittest.TestCase):
    def test_numeric_ordering(self) -> None:
        cases = [
            ("x < 10", 5, True), ("x < 10", 10, False),
            ("x <= 10", 10, True), ("x <= 10", 11, False),
            ("x > 10", 11, True), ("x > 10", 10, False),
            ("x >= 10", 10, True), ("x >= 10", 9, False),
            ("x > -1", 0, True), ("x < 2.5", 2, True), ("x >= 2", 2.0, True),
            ("x > 1.5", 1.25, False),
        ]
        for source, value, expected in cases:
            with self.subTest(source=source, value=value):
                self.assertIs(run(source, {"x": value}), expected)

    def test_string_ordering(self) -> None:
        cases = [
            ('x < "b"', "a", True), ('x < "b"', "b", False),
            ('x <= "b"', "b", True), ('x > "b"', "c", True),
            ('x >= "b"', "a", False), ('x > "B"', "a", True),
            ('x < "abc"', "ab", True),
        ]
        for source, value, expected in cases:
            with self.subTest(source=source, value=value):
                self.assertIs(run(source, {"x": value}), expected)

    def test_invalid_ordering_types_raise(self) -> None:
        cases = [
            ("x < 1", True),
            ("x > 0", False),
            ("x < true", True),
            ("x < true", 1),
            ("x >= false", 0.0),
            ("x < 1", None),
            ("x < null", None),
            ("x < null", 1),
            ('x < "a"', 1),
            ("x < 1", "a"),
            ("x <= 1", [1]),
            ("x >= 1", {"a": 1}),
            ("x > 1", (1,)),
        ]
        for source, value in cases:
            with self.subTest(source=source, value=value):
                with self.assertRaises(EvalError):
                    run(source, {"x": value})


class TestEvaluatorMembership(unittest.TestCase):
    def test_in_matches_any_item(self) -> None:
        self.assertIs(run('x in ["a", "b"]', {"x": "b"}), True)
        self.assertIs(run('x in ["a", "b"]', {"x": "c"}), False)

    def test_in_empty_list(self) -> None:
        self.assertIs(run("x in []", {"x": 1}), False)
        self.assertIs(run("x in []", {"x": None}), False)

    def test_in_uses_strict_equality(self) -> None:
        self.assertIs(run("x in [1]", {"x": True}), False)
        self.assertIs(run("x in [0]", {"x": False}), False)
        self.assertIs(run("x in [true]", {"x": 1}), False)
        self.assertIs(run("x in [1.0]", {"x": 1}), True)
        self.assertIs(run("x in [1, true]", {"x": True}), True)

    def test_in_with_null(self) -> None:
        self.assertIs(run("x in [null]", {"x": None}), True)
        self.assertIs(run("x in [1, null]", {"x": 0}), False)

    def test_in_with_mixed_item_types_never_raises(self) -> None:
        self.assertIs(run('x in ["1", 2, false, null]', {"x": 1}), False)


class TestEvaluatorContainment(unittest.TestCase):
    def test_string_substring(self) -> None:
        self.assertIs(run('x contains "ell"', {"x": "hello"}), True)
        self.assertIs(run('x contains "xyz"', {"x": "hello"}), False)
        self.assertIs(run('x contains ""', {"x": "hello"}), True)
        self.assertIs(run('x contains "H"', {"x": "hello"}), False)

    def test_string_with_non_string_rhs_raises(self) -> None:
        for rhs in ("1", "1.5", "true", "null"):
            with self.subTest(rhs=rhs):
                with self.assertRaises(EvalError):
                    run(f"x contains {rhs}", {"x": "hello 1"})

    def test_list_and_tuple_elements(self) -> None:
        for container in (["a", "b"], ("a", "b")):
            with self.subTest(container=type(container).__name__):
                self.assertIs(run('x contains "a"', {"x": container}), True)
                self.assertIs(run('x contains "c"', {"x": container}), False)

    def test_sequence_uses_strict_equality(self) -> None:
        self.assertIs(run("x contains 1", {"x": [True]}), False)
        self.assertIs(run("x contains true", {"x": [1]}), False)
        self.assertIs(run("x contains 0", {"x": (False,)}), False)
        self.assertIs(run("x contains 1", {"x": [1.0]}), True)
        self.assertIs(run("x contains true", {"x": [0, True]}), True)

    def test_sequence_with_null_and_empty(self) -> None:
        self.assertIs(run("x contains null", {"x": [1, None]}), True)
        self.assertIs(run("x contains null", {"x": []}), False)
        self.assertIs(run('x contains "a"', {"x": ()}), False)

    def test_sequence_element_is_not_substring_matched(self) -> None:
        self.assertIs(run('x contains "a"', {"x": ["abc"]}), False)

    def test_invalid_field_types_raise(self) -> None:
        for value in (1, 1.5, True, None, {"a": 1}, {"a"}):
            with self.subTest(value=value):
                with self.assertRaises(EvalError):
                    run('x contains "a"', {"x": value})


class TestEvaluatorBooleanOperators(unittest.TestCase):
    record = {"a": 1, "b": 2}

    def test_not(self) -> None:
        self.assertIs(run("NOT a == 1", self.record), False)
        self.assertIs(run("NOT a == 2", self.record), True)
        self.assertIs(run("NOT NOT a == 1", self.record), True)

    def test_not_of_missing_field(self) -> None:
        self.assertIs(run("NOT x == null", {}), True)

    def test_and_truth_table(self) -> None:
        for left, right, expected in ((1, 2, True), (1, 0, False), (0, 2, False), (0, 0, False)):
            with self.subTest(left=left, right=right):
                self.assertIs(run(f"a == {left} AND b == {right}", self.record), expected)

    def test_or_truth_table(self) -> None:
        for left, right, expected in ((1, 2, True), (1, 0, True), (0, 2, True), (0, 0, False)):
            with self.subTest(left=left, right=right):
                self.assertIs(run(f"a == {left} OR b == {right}", self.record), expected)

    def test_precedence_affects_result(self) -> None:
        self.assertIs(run("a == 1 OR a == 0 AND b == 0", self.record), True)
        self.assertIs(run("(a == 1 OR a == 0) AND b == 0", self.record), False)


class TestEvaluatorShortCircuit(unittest.TestCase):
    record = {"flag": True}

    def test_right_side_raises_when_evaluated(self) -> None:
        with self.assertRaises(EvalError):
            run("flag < 1", self.record)
        with self.assertRaises(EvalError):
            run("flag == true AND flag < 1", self.record)
        with self.assertRaises(EvalError):
            run("flag == false OR flag < 1", self.record)

    def test_and_skips_right_when_left_is_false(self) -> None:
        self.assertIs(run("flag == false AND flag < 1", self.record), False)
        self.assertIs(run('flag == false AND flag contains "a"', self.record), False)

    def test_or_skips_right_when_left_is_true(self) -> None:
        self.assertIs(run("flag == true OR flag < 1", self.record), True)
        self.assertIs(run('flag == true OR flag contains "a"', self.record), True)

    def test_short_circuit_in_chains(self) -> None:
        self.assertIs(run("flag == false AND flag < 1 AND flag > 2", self.record), False)
        self.assertIs(run("flag == true OR flag < 1 OR flag > 2", self.record), True)
        self.assertIs(run("NOT flag == true AND flag < 1", self.record), False)


# ---------------------------------------------------------------------------
# Compiled filter
# ---------------------------------------------------------------------------


class TestCompiledFilter(unittest.TestCase):
    source = 'age >= 18 AND role in ["admin", "editor"]'
    records = [
        {"age": 30, "role": "admin"},
        {"age": 15, "role": "admin"},
        {"age": 40, "role": "viewer"},
        {"age": 18, "role": "editor"},
        {"role": "admin"},
    ]

    def test_compile_keeps_source_and_ast(self) -> None:
        compiled = compile_filter(self.source)
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, self.source)
        self.assertEqual(compiled.ast, parse(self.source))

    def test_compiled_filter_is_frozen(self) -> None:
        compiled = compile_filter(self.source)
        with self.assertRaises(dataclasses.FrozenInstanceError):
            compiled.source = "x == 1"

    def test_compile_propagates_syntax_errors(self) -> None:
        with self.assertRaises(ParseError) as ctx:
            compile_filter("x ==")
        self.assertEqual(ctx.exception.position, 4)
        with self.assertRaises(LexError) as ctx:
            compile_filter('x == "abc')
        self.assertEqual(ctx.exception.position, 5)

    def test_matches(self) -> None:
        compiled = compile_filter(self.source)
        expected = [True, False, False, True, False]
        for record, outcome in zip(self.records, expected):
            with self.subTest(record=record):
                self.assertIs(compiled.matches(record), outcome)

    def test_matches_is_reusable(self) -> None:
        compiled = compile_filter("x == 1")
        self.assertIs(compiled.matches({"x": 1}), True)
        self.assertIs(compiled.matches({"x": 2}), False)
        self.assertIs(compiled.matches({"x": 1}), True)

    def test_filter_records_keeps_matches_in_order(self) -> None:
        result = compile_filter(self.source).filter_records(self.records)
        self.assertIsInstance(result, list)
        self.assertEqual(result, [self.records[0], self.records[3]])
        self.assertIs(result[0], self.records[0])
        self.assertIs(result[1], self.records[3])

    def test_filter_records_accepts_any_iterable(self) -> None:
        result = compile_filter("x > 1").filter_records({"x": n} for n in range(4))
        self.assertEqual(result, [{"x": 2}, {"x": 3}])

    def test_filter_records_empty_input(self) -> None:
        self.assertEqual(compile_filter("x == 1").filter_records([]), [])

    def test_filter_records_no_matches(self) -> None:
        self.assertEqual(compile_filter("x == 1").filter_records([{"x": 2}, {}]), [])

    def test_filter_records_propagates_eval_error(self) -> None:
        with self.assertRaises(EvalError):
            compile_filter("x < 1").filter_records([{"x": 0}, {"x": "a"}])


if __name__ == "__main__":
    unittest.main()
