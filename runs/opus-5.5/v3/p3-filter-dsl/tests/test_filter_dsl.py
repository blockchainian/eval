"""Specification-driven tests for the filter_dsl library."""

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

A_EQ_1 = ComparisonExpr(FieldRef(("a",)), "==", Literal(1))
B_EQ_2 = ComparisonExpr(FieldRef(("b",)), "==", Literal(2))
C_EQ_3 = ComparisonExpr(FieldRef(("c",)), "==", Literal(3))


class PublicApiTest(unittest.TestCase):
    def test_all_exports_every_public_symbol(self) -> None:
        expected = {
            "FilterError",
            "LexError",
            "ParseError",
            "EvalError",
            "TokenType",
            "Token",
            "tokenize",
            "FieldRef",
            "Literal",
            "ListLiteral",
            "ComparisonExpr",
            "UnaryExpr",
            "BinaryExpr",
            "Expr",
            "parse",
            "evaluate",
            "CompiledFilter",
            "compile_filter",
        }

        self.assertEqual(set(filter_dsl.__all__), expected)

        for name in expected:
            self.assertTrue(hasattr(filter_dsl, name), name)


class ErrorsTest(unittest.TestCase):
    def test_hierarchy(self) -> None:
        for error_type in (LexError, ParseError, EvalError):
            self.assertTrue(issubclass(error_type, FilterError))

        self.assertTrue(issubclass(FilterError, Exception))

    def test_lex_error_attributes(self) -> None:
        error = LexError("bad char", 3)

        self.assertEqual(error.message, "bad char")
        self.assertEqual(error.position, 3)

    def test_parse_error_attributes(self) -> None:
        error = ParseError("unexpected", 7)

        self.assertEqual(error.message, "unexpected")
        self.assertEqual(error.position, 7)

    def test_eval_error_attributes(self) -> None:
        error = EvalError("type mismatch")

        self.assertEqual(error.message, "type mismatch")


class TokenTest(unittest.TestCase):
    def test_token_is_frozen(self) -> None:
        token = Token(TokenType.IDENT, "x", 0)

        with self.assertRaises(dataclasses.FrozenInstanceError):
            token.value = "y"  # type: ignore[misc]

    def test_token_type_values(self) -> None:
        for token_type in TokenType:
            self.assertEqual(token_type.value, token_type.name)


class LexerTokenTypesTest(unittest.TestCase):
    def test_empty_source_yields_only_eof(self) -> None:
        self.assertEqual(tokenize(""), [Token(TokenType.EOF, "", 0)])

    def test_whitespace_only_yields_eof_at_end(self) -> None:
        source = " \t\n\r "

        self.assertEqual(tokenize(source), [Token(TokenType.EOF, "", 5)])

    def test_all_token_types_and_positions(self) -> None:
        source = "( ) [ ] , . == != < <= > >= AND OR NOT IN CONTAINS true false null ident 'str' 42"
        expected = [
            (TokenType.LPAREN, 0),
            (TokenType.RPAREN, 2),
            (TokenType.LBRACKET, 4),
            (TokenType.RBRACKET, 6),
            (TokenType.COMMA, 8),
            (TokenType.DOT, 10),
            (TokenType.EQ, 12),
            (TokenType.NEQ, 15),
            (TokenType.LT, 18),
            (TokenType.LTE, 20),
            (TokenType.GT, 23),
            (TokenType.GTE, 25),
            (TokenType.AND, 28),
            (TokenType.OR, 32),
            (TokenType.NOT, 35),
            (TokenType.IN, 39),
            (TokenType.CONTAINS, 42),
            (TokenType.BOOL, 51),
            (TokenType.BOOL, 56),
            (TokenType.NULL, 62),
            (TokenType.IDENT, 67),
            (TokenType.STRING, 73),
            (TokenType.NUMBER, 79),
            (TokenType.EOF, 81),
        ]

        tokens = tokenize(source)

        self.assertEqual([(t.type, t.position) for t in tokens], expected)

    def test_operators_without_spaces(self) -> None:
        tokens = tokenize("a<=1")

        self.assertEqual(
            tokens,
            [
                Token(TokenType.IDENT, "a", 0),
                Token(TokenType.LTE, "<=", 1),
                Token(TokenType.NUMBER, "1", 3),
                Token(TokenType.EOF, "", 4),
            ],
        )

    def test_two_char_operators_preferred_over_one_char(self) -> None:
        cases = {
            "<=": TokenType.LTE,
            ">=": TokenType.GTE,
            "==": TokenType.EQ,
            "!=": TokenType.NEQ,
            "<": TokenType.LT,
            ">": TokenType.GT,
        }

        for source, token_type in cases.items():
            with self.subTest(source=source):
                tokens = tokenize(source)

                self.assertEqual([t.type for t in tokens], [token_type, TokenType.EOF])

    def test_eof_always_last(self) -> None:
        tokens = tokenize("x == 1")

        self.assertEqual(tokens[-1], Token(TokenType.EOF, "", 6))


class LexerIdentifierTest(unittest.TestCase):
    def test_identifier_forms(self) -> None:
        for source in ("x", "_", "_a1", "a_b_2", "Name", "ABC123"):
            with self.subTest(source=source):
                self.assertEqual(
                    tokenize(source),
                    [Token(TokenType.IDENT, source, 0), Token(TokenType.EOF, "", len(source))],
                )

    def test_keyword_prefixes_are_identifiers(self) -> None:
        for source in ("android", "ORDER", "nothing", "inx", "index", "trueish", "falsey", "null_value", "contains_x"):
            with self.subTest(source=source):
                tokens = tokenize(source)

                self.assertEqual(tokens[0], Token(TokenType.IDENT, source, 0))

    def test_dotted_path_tokens(self) -> None:
        tokens = tokenize("a.b.c")

        self.assertEqual(
            tokens,
            [
                Token(TokenType.IDENT, "a", 0),
                Token(TokenType.DOT, ".", 1),
                Token(TokenType.IDENT, "b", 2),
                Token(TokenType.DOT, ".", 3),
                Token(TokenType.IDENT, "c", 4),
                Token(TokenType.EOF, "", 5),
            ],
        )


class LexerKeywordTest(unittest.TestCase):
    def test_keywords_case_insensitive(self) -> None:
        cases = {
            TokenType.AND: ("AND", "and", "And", "aNd"),
            TokenType.OR: ("OR", "or", "Or", "oR"),
            TokenType.NOT: ("NOT", "not", "Not", "nOt"),
            TokenType.IN: ("IN", "in", "In", "iN"),
            TokenType.CONTAINS: ("CONTAINS", "contains", "Contains", "cOnTaInS"),
        }

        for token_type, spellings in cases.items():
            for source in spellings:
                with self.subTest(source=source):
                    tokens = tokenize(source)

                    self.assertEqual(tokens[0].type, token_type)
                    self.assertEqual(tokens[0].position, 0)

    def test_bool_normalized_lowercase(self) -> None:
        cases = {
            "true": "true",
            "TRUE": "true",
            "True": "true",
            "false": "false",
            "FALSE": "false",
            "fAlSe": "false",
        }

        for source, value in cases.items():
            with self.subTest(source=source):
                self.assertEqual(tokenize(source)[0], Token(TokenType.BOOL, value, 0))

    def test_null_normalized_lowercase(self) -> None:
        for source in ("null", "NULL", "Null", "nUlL"):
            with self.subTest(source=source):
                self.assertEqual(tokenize(source)[0], Token(TokenType.NULL, "null", 0))


class LexerStringTest(unittest.TestCase):
    def test_double_quoted(self) -> None:
        self.assertEqual(tokenize('"hello"')[0], Token(TokenType.STRING, "hello", 0))

    def test_single_quoted(self) -> None:
        self.assertEqual(tokenize("'hello'")[0], Token(TokenType.STRING, "hello", 0))

    def test_empty_strings(self) -> None:
        self.assertEqual(tokenize('""')[0], Token(TokenType.STRING, "", 0))
        self.assertEqual(tokenize("''")[0], Token(TokenType.STRING, "", 0))

    def test_position_is_opening_quote(self) -> None:
        tokens = tokenize('name == "Bob"')

        self.assertEqual(tokens[2], Token(TokenType.STRING, "Bob", 8))
        self.assertEqual(tokens[3], Token(TokenType.EOF, "", 13))

    def test_other_quote_inside_needs_no_escape(self) -> None:
        self.assertEqual(tokenize("'say \"hi\"'")[0].value, 'say "hi"')
        self.assertEqual(tokenize('"it\'s"')[0].value, "it's")

    def test_whitespace_preserved_inside_string(self) -> None:
        self.assertEqual(tokenize('"  a b  "')[0].value, "  a b  ")

    def test_escape_sequences(self) -> None:
        cases = {
            r'"a\\b"': "a\\b",
            r'"a\"b"': 'a"b',
            r'"a\'b"': "a'b",
            r'"a\nb"': "a\nb",
            r'"a\tb"': "a\tb",
            r"'a\\b'": "a\\b",
            r"'a\"b'": 'a"b',
            r"'a\'b'": "a'b",
            r"'a\nb'": "a\nb",
            r"'a\tb'": "a\tb",
            r'"\\\n\t"': "\\\n\t",
        }

        for source, value in cases.items():
            with self.subTest(source=source):
                self.assertEqual(tokenize(source)[0], Token(TokenType.STRING, value, 0))

    def test_escaped_backslash_before_closing_quote(self) -> None:
        tokens = tokenize(r'"a\\" x')

        self.assertEqual(tokens[0], Token(TokenType.STRING, "a\\", 0))
        self.assertEqual(tokens[1], Token(TokenType.IDENT, "x", 6))


class LexerNumberTest(unittest.TestCase):
    def test_number_forms(self) -> None:
        for source in ("0", "42", "-7", "3.14", "-0.5", "1000000", "10.25"):
            with self.subTest(source=source):
                self.assertEqual(
                    tokenize(source),
                    [Token(TokenType.NUMBER, source, 0), Token(TokenType.EOF, "", len(source))],
                )

    def test_negative_number_after_operator(self) -> None:
        tokens = tokenize("x==-7")

        self.assertEqual(tokens[2], Token(TokenType.NUMBER, "-7", 3))

    def test_number_inside_list(self) -> None:
        tokens = tokenize("[1,-2.5]")

        self.assertEqual(
            tokens,
            [
                Token(TokenType.LBRACKET, "[", 0),
                Token(TokenType.NUMBER, "1", 1),
                Token(TokenType.COMMA, ",", 2),
                Token(TokenType.NUMBER, "-2.5", 3),
                Token(TokenType.RBRACKET, "]", 7),
                Token(TokenType.EOF, "", 8),
            ],
        )


class LexerErrorTest(unittest.TestCase):
    def assert_lex_error(self, source: str, position: int) -> None:
        with self.assertRaises(LexError) as context:
            tokenize(source)

        self.assertEqual(context.exception.position, position)

    def test_unterminated_string_at_opening_quote(self) -> None:
        cases = {
            '"abc': 0,
            "'abc": 0,
            'name == "abc': 8,
            "x == 'a\"": 5,
            '"': 0,
            "x == 'abc\\'": 5,
        }

        for source, position in cases.items():
            with self.subTest(source=source):
                self.assert_lex_error(source, position)

    def test_invalid_escape_at_backslash(self) -> None:
        cases = {
            r'"\x"': 1,
            r'"ab\q"': 3,
            r"x == 'a\rb'": 7,
            r'"\0"': 1,
            r'"\r"': 1,
            r"'a\b'": 2,
        }

        for source, position in cases.items():
            with self.subTest(source=source):
                self.assert_lex_error(source, position)

    def test_lone_equals(self) -> None:
        for source, position in {"=": 0, "x = 1": 2, "x =": 2, "a< =1": 3}.items():
            with self.subTest(source=source):
                self.assert_lex_error(source, position)

    def test_lone_bang(self) -> None:
        for source, position in {"!": 0, "x ! 1": 2, "x !1": 2, "NOT !x": 4}.items():
            with self.subTest(source=source):
                self.assert_lex_error(source, position)

    def test_lone_minus(self) -> None:
        for source, position in {"-": 0, "x == -": 5, "x == - 1": 5, "x == -a": 5, "x - 1": 2}.items():
            with self.subTest(source=source):
                self.assert_lex_error(source, position)

    def test_trailing_dot_at_dot(self) -> None:
        for source, position in {"3.": 1, "x == 3.": 6, "x == -12.": 8, "x == 3.a": 6, "x == 3. ": 6}.items():
            with self.subTest(source=source):
                self.assert_lex_error(source, position)

    def test_unexpected_characters(self) -> None:
        cases = {
            "@": 0,
            "x == 1 @": 7,
            "x # 1": 2,
            "$x": 0,
            "a & b": 2,
            "a | b": 2,
            "{": 0,
            "x == 1;": 6,
            "café == 1": 3,
            "x == `a`": 5,
        }

        for source, position in cases.items():
            with self.subTest(source=source):
                self.assert_lex_error(source, position)

    def test_lex_error_is_filter_error(self) -> None:
        with self.assertRaises(FilterError):
            tokenize("@")


class AstNodesTest(unittest.TestCase):
    def test_nodes_are_frozen(self) -> None:
        nodes_and_fields = [
            (FieldRef(("a",)), "path"),
            (Literal(1), "value"),
            (ListLiteral((Literal(1),)), "items"),
            (A_EQ_1, "operator"),
            (UnaryExpr("NOT", A_EQ_1), "operand"),
            (BinaryExpr("AND", A_EQ_1, B_EQ_2), "left"),
        ]

        for node, field_name in nodes_and_fields:
            with self.subTest(node=type(node).__name__):
                with self.assertRaises(dataclasses.FrozenInstanceError):
                    setattr(node, field_name, None)

    def test_nodes_compare_by_value_and_hash(self) -> None:
        first = BinaryExpr("OR", A_EQ_1, UnaryExpr("NOT", B_EQ_2))
        second = BinaryExpr("OR", A_EQ_1, UnaryExpr("NOT", B_EQ_2))

        self.assertEqual(first, second)
        self.assertEqual(hash(first), hash(second))


class ParserComparisonTest(unittest.TestCase):
    def test_all_symbol_operators(self) -> None:
        for operator in ("==", "!=", "<", "<=", ">", ">="):
            with self.subTest(operator=operator):
                self.assertEqual(
                    parse(f"a {operator} 1"),
                    ComparisonExpr(FieldRef(("a",)), operator, Literal(1)),
                )

    def test_literal_kinds(self) -> None:
        cases = {
            'a == "x"': "x",
            "a == 'y'": "y",
            "a == 42": 42,
            "a == -7": -7,
            "a == 3.14": 3.14,
            "a == -0.5": -0.5,
            "a == true": True,
            "a == FALSE": False,
            "a == null": None,
            "a == NULL": None,
        }

        for source, value in cases.items():
            with self.subTest(source=source):
                expr = parse(source)

                self.assertIsInstance(expr, ComparisonExpr)
                self.assertIs(type(expr.value.value), type(value))
                self.assertEqual(expr.value, Literal(value))

    def test_int_vs_float_by_dot(self) -> None:
        integer = parse("a == 1").value.value
        floating = parse("a == 1.0").value.value

        self.assertIs(type(integer), int)
        self.assertIs(type(floating), float)
        self.assertEqual(floating, 1.0)

    def test_dotted_field_path(self) -> None:
        self.assertEqual(
            parse("user.address.city == 'Paris'"),
            ComparisonExpr(FieldRef(("user", "address", "city")), "==", Literal("Paris")),
        )

    def test_in_with_non_empty_list(self) -> None:
        self.assertEqual(
            parse("a in [1, 'two', 3.5, true, null]"),
            ComparisonExpr(
                FieldRef(("a",)),
                "in",
                ListLiteral((Literal(1), Literal("two"), Literal(3.5), Literal(True), Literal(None))),
            ),
        )

    def test_in_with_single_item_list(self) -> None:
        self.assertEqual(
            parse("a in [1]"),
            ComparisonExpr(FieldRef(("a",)), "in", ListLiteral((Literal(1),))),
        )

    def test_in_with_empty_list(self) -> None:
        self.assertEqual(
            parse("a in []"),
            ComparisonExpr(FieldRef(("a",)), "in", ListLiteral(())),
        )

    def test_in_operator_normalized_lowercase(self) -> None:
        for source in ("a IN [1]", "a In [1]", "a in [1]"):
            with self.subTest(source=source):
                self.assertEqual(parse(source).operator, "in")

    def test_contains_operator_normalized_lowercase(self) -> None:
        for source in ("a CONTAINS 'x'", "a Contains 'x'", "a contains 'x'"):
            with self.subTest(source=source):
                self.assertEqual(
                    parse(source),
                    ComparisonExpr(FieldRef(("a",)), "contains", Literal("x")),
                )

    def test_contains_accepts_any_literal(self) -> None:
        for source, value in {"a contains 1": 1, "a contains true": True, "a contains null": None}.items():
            with self.subTest(source=source):
                self.assertEqual(parse(source).value, Literal(value))


class ParserBooleanTest(unittest.TestCase):
    def test_and_binds_tighter_than_or(self) -> None:
        self.assertEqual(
            parse("a == 1 OR b == 2 AND c == 3"),
            BinaryExpr("OR", A_EQ_1, BinaryExpr("AND", B_EQ_2, C_EQ_3)),
        )
        self.assertEqual(
            parse("a == 1 AND b == 2 OR c == 3"),
            BinaryExpr("OR", BinaryExpr("AND", A_EQ_1, B_EQ_2), C_EQ_3),
        )

    def test_not_binds_tighter_than_and(self) -> None:
        self.assertEqual(
            parse("NOT a == 1 AND b == 2"),
            BinaryExpr("AND", UnaryExpr("NOT", A_EQ_1), B_EQ_2),
        )

    def test_not_binds_tighter_than_or(self) -> None:
        self.assertEqual(
            parse("a == 1 OR NOT b == 2"),
            BinaryExpr("OR", A_EQ_1, UnaryExpr("NOT", B_EQ_2)),
        )

    def test_and_left_associative(self) -> None:
        self.assertEqual(
            parse("a == 1 AND b == 2 AND c == 3"),
            BinaryExpr("AND", BinaryExpr("AND", A_EQ_1, B_EQ_2), C_EQ_3),
        )

    def test_or_left_associative(self) -> None:
        self.assertEqual(
            parse("a == 1 OR b == 2 OR c == 3"),
            BinaryExpr("OR", BinaryExpr("OR", A_EQ_1, B_EQ_2), C_EQ_3),
        )

    def test_parentheses_override_precedence(self) -> None:
        self.assertEqual(
            parse("(a == 1 OR b == 2) AND c == 3"),
            BinaryExpr("AND", BinaryExpr("OR", A_EQ_1, B_EQ_2), C_EQ_3),
        )
        self.assertEqual(
            parse("a == 1 AND (b == 2 OR c == 3)"),
            BinaryExpr("AND", A_EQ_1, BinaryExpr("OR", B_EQ_2, C_EQ_3)),
        )

    def test_parentheses_override_associativity(self) -> None:
        self.assertEqual(
            parse("a == 1 OR (b == 2 OR c == 3)"),
            BinaryExpr("OR", A_EQ_1, BinaryExpr("OR", B_EQ_2, C_EQ_3)),
        )

    def test_nested_parentheses(self) -> None:
        self.assertEqual(parse("((a == 1))"), A_EQ_1)
        self.assertEqual(
            parse("(((a == 1) AND ((b == 2))))"),
            BinaryExpr("AND", A_EQ_1, B_EQ_2),
        )

    def test_not_with_parentheses(self) -> None:
        self.assertEqual(
            parse("NOT (a == 1 OR b == 2)"),
            UnaryExpr("NOT", BinaryExpr("OR", A_EQ_1, B_EQ_2)),
        )

    def test_chained_not(self) -> None:
        self.assertEqual(parse("NOT NOT a == 1"), UnaryExpr("NOT", UnaryExpr("NOT", A_EQ_1)))
        self.assertEqual(
            parse("NOT NOT NOT a == 1"),
            UnaryExpr("NOT", UnaryExpr("NOT", UnaryExpr("NOT", A_EQ_1))),
        )

    def test_boolean_operators_normalized_uppercase(self) -> None:
        self.assertEqual(
            parse("not a == 1 and b == 2 or c == 3"),
            BinaryExpr("OR", BinaryExpr("AND", UnaryExpr("NOT", A_EQ_1), B_EQ_2), C_EQ_3),
        )
        self.assertEqual(parse("a == 1 And b == 2").operator, "AND")
        self.assertEqual(parse("a == 1 oR b == 2").operator, "OR")
        self.assertEqual(parse("nOt a == 1").operator, "NOT")


class ParserErrorTest(unittest.TestCase):
    def assert_parse_error(self, source: str, position: int) -> None:
        with self.assertRaises(ParseError) as context:
            parse(source)

        self.assertEqual(context.exception.position, position)

    def test_empty_input(self) -> None:
        for source, position in {"": 0, "   ": 3, "\n\t": 2}.items():
            with self.subTest(source=repr(source)):
                self.assert_parse_error(source, position)

    def test_missing_rhs(self) -> None:
        cases = {
            "x ==": 4,
            "x == ": 5,
            "x in": 4,
            "x contains": 10,
            "x == AND y == 1": 5,
            "(x == )": 6,
        }

        for source, position in cases.items():
            with self.subTest(source=source):
                self.assert_parse_error(source, position)

    def test_wrong_rhs_kind(self) -> None:
        cases = {
            "x == [1]": 5,
            "x != []": 5,
            "x < [1]": 4,
            "tags contains [1]": 14,
            "x in 1": 5,
            "x in 'a'": 5,
            "x in null": 5,
            "x == y": 5,
            "x in y": 5,
        }

        for source, position in cases.items():
            with self.subTest(source=source):
                self.assert_parse_error(source, position)

    def test_bad_list_contents(self) -> None:
        cases = {
            "x in [1,]": 8,
            "x in [,]": 6,
            "x in [,1]": 6,
            "x in [1 2]": 8,
            "x in [y]": 6,
            "x in [[1]]": 6,
            "x in [1,,2]": 8,
        }

        for source, position in cases.items():
            with self.subTest(source=source):
                self.assert_parse_error(source, position)

    def test_unclosed_paren(self) -> None:
        for source, position in {"(x == 1": 7, "((x == 1)": 9, "(": 1, "NOT (x == 1 AND y == 2": 22}.items():
            with self.subTest(source=source):
                self.assert_parse_error(source, position)

    def test_unclosed_bracket(self) -> None:
        for source, position in {"x in [1, 2": 10, "x in [": 6, "x in [1": 7, "(x in [1)": 8}.items():
            with self.subTest(source=source):
                self.assert_parse_error(source, position)

    def test_trailing_tokens(self) -> None:
        cases = {
            "x == 1 y": 7,
            "x == 1)": 6,
            "(x == 1))": 8,
            "x == 1 2": 7,
            "x == 1 x == 2": 7,
            "x == 1 NOT y == 2": 7,
        }

        for source, position in cases.items():
            with self.subTest(source=source):
                self.assert_parse_error(source, position)

    def test_unexpected_tokens(self) -> None:
        cases = {
            "AND x == 1": 0,
            "x == 1 AND": 10,
            "x == 1 OR OR y == 2": 10,
            "NOT": 3,
            "()": 1,
            "x": 1,
            "x 1": 2,
            "== 1": 0,
            "1 == 1": 0,
            "x.": 2,
            "x..y == 1": 2,
            ".x == 1": 0,
            "x. == 1": 3,
            "x == 1 AND (": 12,
        }

        for source, position in cases.items():
            with self.subTest(source=source):
                self.assert_parse_error(source, position)

    def test_parse_error_is_filter_error(self) -> None:
        with self.assertRaises(FilterError):
            parse("")

    def test_lex_errors_propagate_through_parse(self) -> None:
        with self.assertRaises(LexError) as context:
            parse("x = 1")

        self.assertEqual(context.exception.position, 2)


class EvaluatorFieldResolutionTest(unittest.TestCase):
    def test_top_level_field(self) -> None:
        self.assertIs(evaluate(parse("a == 1"), {"a": 1}), True)
        self.assertIs(evaluate(parse("a == 1"), {"a": 2}), False)

    def test_nested_field(self) -> None:
        record = {"user": {"address": {"city": "Paris"}}}

        self.assertIs(evaluate(parse("user.address.city == 'Paris'"), record), True)
        self.assertIs(evaluate(parse("user.address.city == 'Rome'"), record), False)

    def test_nested_field_through_non_dict_mapping(self) -> None:
        record = types.MappingProxyType({"a": types.MappingProxyType({"b": 5})})

        self.assertIs(evaluate(parse("a.b == 5"), record), True)

    def test_missing_intermediate_key(self) -> None:
        record = {"user": {"name": "x"}}

        self.assertIs(evaluate(parse("user.address.city == null"), record), False)
        self.assertIs(evaluate(parse("user.address.city != null"), record), True)

    def test_non_mapping_intermediate_resolves_missing(self) -> None:
        for value in ("text", [1, 2], None, 5, ("a", "b")):
            with self.subTest(value=value):
                record = {"a": value}

                self.assertIs(evaluate(parse("a.b == null"), record), False)
                self.assertIs(evaluate(parse("a.b != null"), record), True)
                self.assertIs(evaluate(parse("a.b > 1"), record), False)

    def test_field_holding_mapping_is_value(self) -> None:
        record = {"a": {"b": None}}

        self.assertIs(evaluate(parse("a.b == null"), record), True)


class EvaluatorMissingVsNullTest(unittest.TestCase):
    def test_missing_equals_anything_false(self) -> None:
        for source in ("x == null", "x == 1", "x == 'a'", "x == true", "x == false"):
            with self.subTest(source=source):
                self.assertIs(evaluate(parse(source), {}), False)

    def test_missing_not_equals_anything_true(self) -> None:
        for source in ("x != null", "x != 1", "x != 'a'", "x != true"):
            with self.subTest(source=source):
                self.assertIs(evaluate(parse(source), {}), True)

    def test_present_none(self) -> None:
        record = {"x": None}

        self.assertIs(evaluate(parse("x == null"), record), True)
        self.assertIs(evaluate(parse("x != null"), record), False)
        self.assertIs(evaluate(parse("x == 0"), record), False)
        self.assertIs(evaluate(parse("x != 0"), record), True)

    def test_falsy_values_are_not_null(self) -> None:
        for value in (0, False, "", 0.0):
            with self.subTest(value=value):
                self.assertIs(evaluate(parse("x == null"), {"x": value}), False)
                self.assertIs(evaluate(parse("x != null"), {"x": value}), True)

    def test_missing_ordering_false(self) -> None:
        for operator in ("<", "<=", ">", ">="):
            with self.subTest(operator=operator):
                self.assertIs(evaluate(parse(f"x {operator} 1"), {}), False)
                self.assertIs(evaluate(parse(f"x {operator} true"), {}), False)
                self.assertIs(evaluate(parse(f"x {operator} null"), {}), False)

    def test_missing_in_false(self) -> None:
        self.assertIs(evaluate(parse("x in [null]"), {}), False)
        self.assertIs(evaluate(parse("x in [1, 2]"), {}), False)

    def test_missing_contains_false(self) -> None:
        self.assertIs(evaluate(parse("x contains 'a'"), {}), False)
        self.assertIs(evaluate(parse("x contains 1"), {}), False)


class EvaluatorStrictEqualityTest(unittest.TestCase):
    def test_bool_not_equal_to_int_or_float(self) -> None:
        cases = [
            ({"x": True}, "x == 1", False),
            ({"x": False}, "x == 0", False),
            ({"x": True}, "x == 1.0", False),
            ({"x": False}, "x == 0.0", False),
            ({"x": 1}, "x == true", False),
            ({"x": 0}, "x == false", False),
            ({"x": 1.0}, "x == true", False),
            ({"x": True}, "x != 1", True),
            ({"x": False}, "x != 0", True),
            ({"x": 1}, "x != true", True),
        ]

        for record, source, expected in cases:
            with self.subTest(record=record, source=source):
                self.assertIs(evaluate(parse(source), record), expected)

    def test_bool_equals_bool(self) -> None:
        self.assertIs(evaluate(parse("x == true"), {"x": True}), True)
        self.assertIs(evaluate(parse("x == false"), {"x": False}), True)
        self.assertIs(evaluate(parse("x == false"), {"x": True}), False)
        self.assertIs(evaluate(parse("x != false"), {"x": True}), True)

    def test_int_float_numeric_equality(self) -> None:
        self.assertIs(evaluate(parse("x == 1.0"), {"x": 1}), True)
        self.assertIs(evaluate(parse("x == 1"), {"x": 1.0}), True)
        self.assertIs(evaluate(parse("x != 1.0"), {"x": 1}), False)
        self.assertIs(evaluate(parse("x == -0.5"), {"x": -0.5}), True)

    def test_mismatched_types_not_equal(self) -> None:
        cases = [
            ({"x": "1"}, "x == 1", False),
            ({"x": 1}, "x == '1'", False),
            ({"x": None}, "x == false", False),
            ({"x": False}, "x == null", False),
            ({"x": [1]}, "x == 1", False),
            ({"x": "1"}, "x != 1", True),
        ]

        for record, source, expected in cases:
            with self.subTest(record=record, source=source):
                self.assertIs(evaluate(parse(source), record), expected)

    def test_string_equality(self) -> None:
        self.assertIs(evaluate(parse("x == 'abc'"), {"x": "abc"}), True)
        self.assertIs(evaluate(parse("x == 'ABC'"), {"x": "abc"}), False)
        self.assertIs(evaluate(parse("x != 'ABC'"), {"x": "abc"}), True)


class EvaluatorOrderingTest(unittest.TestCase):
    def test_numeric_ordering(self) -> None:
        cases = [
            ("x < 3", 2, True),
            ("x < 2", 2, False),
            ("x <= 2", 2, True),
            ("x <= 1", 2, False),
            ("x > 1.5", 2, True),
            ("x > 2", 2, False),
            ("x >= 2.0", 2, True),
            ("x >= 3", 2, False),
            ("x < 0", -1, True),
            ("x > -0.5", 0.25, True),
        ]

        for source, value, expected in cases:
            with self.subTest(source=source, value=value):
                self.assertIs(evaluate(parse(source), {"x": value}), expected)

    def test_string_ordering(self) -> None:
        cases = [
            ("x < 'b'", "a", True),
            ("x < 'abd'", "abc", True),
            ("x > 'abd'", "abc", False),
            ("x <= 'abc'", "abc", True),
            ("x >= 'abc'", "abc", True),
            ("x > 'B'", "a", True),
            ("x < 'a'", "", True),
        ]

        for source, value, expected in cases:
            with self.subTest(source=source, value=value):
                self.assertIs(evaluate(parse(source), {"x": value}), expected)

    def test_invalid_ordering_types_raise(self) -> None:
        cases = [
            ({"x": True}, "x > 0"),
            ({"x": False}, "x < 1.5"),
            ({"x": 1}, "x > true"),
            ({"x": True}, "x >= true"),
            ({"x": None}, "x < 1"),
            ({"x": 1}, "x < null"),
            ({"x": None}, "x <= null"),
            ({"x": "a"}, "x < 1"),
            ({"x": 1}, "x > 'a'"),
            ({"x": [1]}, "x > 0"),
            ({"x": {"a": 1}}, "x > 0"),
            ({"x": (1,)}, "x >= 1"),
        ]

        for record, source in cases:
            with self.subTest(record=record, source=source):
                with self.assertRaises(EvalError):
                    evaluate(parse(source), record)

    def test_eval_error_is_filter_error(self) -> None:
        with self.assertRaises(FilterError):
            evaluate(parse("x > 1"), {"x": "a"})


class EvaluatorMembershipTest(unittest.TestCase):
    def test_in_matches(self) -> None:
        cases = [
            ({"x": 2}, "x in [1, 2, 3]", True),
            ({"x": 4}, "x in [1, 2, 3]", False),
            ({"x": "b"}, "x in ['a', 'b']", True),
            ({"x": "c"}, "x in ['a', 'b']", False),
            ({"x": None}, "x in [1, null]", True),
            ({"x": True}, "x in [true]", True),
            ({"x": 1}, "x in []", False),
            ({"x": None}, "x in []", False),
        ]

        for record, source, expected in cases:
            with self.subTest(record=record, source=source):
                self.assertIs(evaluate(parse(source), record), expected)

    def test_in_uses_strict_equality(self) -> None:
        cases = [
            ({"x": True}, "x in [1]", False),
            ({"x": False}, "x in [0]", False),
            ({"x": True}, "x in [1.0]", False),
            ({"x": 1}, "x in [true]", False),
            ({"x": 0}, "x in [false]", False),
            ({"x": 1}, "x in [1.0]", True),
            ({"x": 2.0}, "x in [1, 2]", True),
            ({"x": "1"}, "x in [1]", False),
            ({"x": 0}, "x in [null]", False),
        ]

        for record, source, expected in cases:
            with self.subTest(record=record, source=source):
                self.assertIs(evaluate(parse(source), record), expected)


class EvaluatorContainmentTest(unittest.TestCase):
    def test_string_contains_string(self) -> None:
        cases = [
            ("hello world", "x contains 'lo w'", True),
            ("hello world", "x contains 'z'", False),
            ("hello", "x contains ''", True),
            ("", "x contains ''", True),
            ("Hello", "x contains 'hello'", False),
        ]

        for value, source, expected in cases:
            with self.subTest(value=value, source=source):
                self.assertIs(evaluate(parse(source), {"x": value}), expected)

    def test_string_contains_non_string_raises(self) -> None:
        for source in ("x contains 1", "x contains 1.5", "x contains true", "x contains null"):
            with self.subTest(source=source):
                with self.assertRaises(EvalError):
                    evaluate(parse(source), {"x": "1 true null"})

    def test_list_and_tuple_contains(self) -> None:
        cases = [
            (["a", "b"], "x contains 'a'", True),
            (["a", "b"], "x contains 'c'", False),
            (("a", "b"), "x contains 'b'", True),
            ((1, 2), "x contains 3", False),
            ([1, 2], "x contains 2", True),
            ([None], "x contains null", True),
            ([], "x contains null", False),
            ([True], "x contains true", True),
            (["ab"], "x contains 'a'", False),
        ]

        for value, source, expected in cases:
            with self.subTest(value=value, source=source):
                self.assertIs(evaluate(parse(source), {"x": value}), expected)

    def test_sequence_contains_uses_strict_equality(self) -> None:
        cases = [
            ([1, 2], "x contains true", False),
            ([0], "x contains false", False),
            ([True], "x contains 1", False),
            ((False,), "x contains 0", False),
            ([1.0], "x contains true", False),
            ([1], "x contains 1.0", True),
            ((2.0,), "x contains 2", True),
        ]

        for value, source, expected in cases:
            with self.subTest(value=value, source=source):
                self.assertIs(evaluate(parse(source), {"x": value}), expected)

    def test_invalid_field_types_raise(self) -> None:
        for value in (1, 1.5, True, False, None, {"a": 1}, {"a"}):
            with self.subTest(value=value):
                with self.assertRaises(EvalError):
                    evaluate(parse("x contains 'a'"), {"x": value})


class EvaluatorBooleanTest(unittest.TestCase):
    def test_not(self) -> None:
        self.assertIs(evaluate(parse("NOT a == 1"), {"a": 1}), False)
        self.assertIs(evaluate(parse("NOT a == 1"), {"a": 2}), True)
        self.assertIs(evaluate(parse("NOT NOT a == 1"), {"a": 1}), True)

    def test_not_of_missing(self) -> None:
        self.assertIs(evaluate(parse("NOT a == 1"), {}), True)
        self.assertIs(evaluate(parse("NOT a > 1"), {}), True)

    def test_and_truth_table(self) -> None:
        for a, b in ((1, 2), (1, 0), (0, 2), (0, 0)):
            with self.subTest(a=a, b=b):
                expected = a == 1 and b == 2

                self.assertIs(evaluate(parse("a == 1 AND b == 2"), {"a": a, "b": b}), expected)

    def test_or_truth_table(self) -> None:
        for a, b in ((1, 2), (1, 0), (0, 2), (0, 0)):
            with self.subTest(a=a, b=b):
                expected = a == 1 or b == 2

                self.assertIs(evaluate(parse("a == 1 OR b == 2"), {"a": a, "b": b}), expected)

    def test_precedence_in_evaluation(self) -> None:
        source = "a == 1 OR b == 2 AND c == 3"

        self.assertIs(evaluate(parse(source), {"a": 1, "b": 0, "c": 0}), True)
        self.assertIs(evaluate(parse(source), {"a": 0, "b": 2, "c": 0}), False)
        self.assertIs(evaluate(parse("(a == 1 OR b == 2) AND c == 3"), {"a": 1, "b": 0, "c": 0}), False)

    def test_evaluate_hand_built_ast(self) -> None:
        expr = BinaryExpr(
            "OR",
            UnaryExpr("NOT", A_EQ_1),
            ComparisonExpr(FieldRef(("tags",)), "in", ListLiteral((Literal("x"),))),
        )

        self.assertIs(evaluate(expr, {"a": 1, "tags": "x"}), True)
        self.assertIs(evaluate(expr, {"a": 1, "tags": "y"}), False)


class EvaluatorShortCircuitTest(unittest.TestCase):
    RAISING_RHS = "y > 1"
    RAISING_RECORD_PART = {"y": "not-a-number"}

    def test_rhs_raises_when_evaluated(self) -> None:
        with self.assertRaises(EvalError):
            evaluate(parse(self.RAISING_RHS), self.RAISING_RECORD_PART)

    def test_and_skips_right_when_left_false(self) -> None:
        record = {"x": 2, **self.RAISING_RECORD_PART}

        self.assertIs(evaluate(parse(f"x == 1 AND {self.RAISING_RHS}"), record), False)

    def test_and_evaluates_right_when_left_true(self) -> None:
        record = {"x": 1, **self.RAISING_RECORD_PART}

        with self.assertRaises(EvalError):
            evaluate(parse(f"x == 1 AND {self.RAISING_RHS}"), record)

    def test_or_skips_right_when_left_true(self) -> None:
        record = {"x": 1, **self.RAISING_RECORD_PART}

        self.assertIs(evaluate(parse(f"x == 1 OR {self.RAISING_RHS}"), record), True)

    def test_or_evaluates_right_when_left_false(self) -> None:
        record = {"x": 2, **self.RAISING_RECORD_PART}

        with self.assertRaises(EvalError):
            evaluate(parse(f"x == 1 OR {self.RAISING_RHS}"), record)

    def test_left_side_always_evaluated(self) -> None:
        record = {"x": 1, **self.RAISING_RECORD_PART}

        with self.assertRaises(EvalError):
            evaluate(parse(f"{self.RAISING_RHS} AND x == 2"), record)

        with self.assertRaises(EvalError):
            evaluate(parse(f"{self.RAISING_RHS} OR x == 1"), record)

    def test_short_circuit_skips_whole_subtree(self) -> None:
        record = {"x": 2, "n": 5, **self.RAISING_RECORD_PART}
        source = f"x == 1 AND (n contains 'a' OR {self.RAISING_RHS})"

        self.assertIs(evaluate(parse(source), record), False)

    def test_short_circuit_with_missing_left(self) -> None:
        record = {"n": 5}

        self.assertIs(evaluate(parse("x > 0 AND n contains 'a'"), record), False)
        self.assertIs(evaluate(parse("x != 0 OR n contains 'a'"), record), True)

    def test_short_circuit_in_chained_operators(self) -> None:
        record = {"a": 1, "b": 0, **self.RAISING_RECORD_PART}

        self.assertIs(evaluate(parse(f"a == 1 OR b == 2 AND {self.RAISING_RHS}"), record), True)
        self.assertIs(evaluate(parse(f"b == 2 AND {self.RAISING_RHS} OR a == 1"), record), True)


class CompileFilterTest(unittest.TestCase):
    def test_returns_compiled_filter_with_source_and_ast(self) -> None:
        source = "age >= 18 AND status == 'active'"

        compiled = compile_filter(source)

        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, source)
        self.assertEqual(compiled.ast, parse(source))

    def test_compiled_filter_is_frozen(self) -> None:
        compiled = compile_filter("a == 1")

        with self.assertRaises(dataclasses.FrozenInstanceError):
            compiled.source = "b == 2"  # type: ignore[misc]

    def test_compile_raises_parse_error(self) -> None:
        with self.assertRaises(ParseError) as context:
            compile_filter("a ==")

        self.assertEqual(context.exception.position, 4)

    def test_compile_raises_lex_error(self) -> None:
        with self.assertRaises(LexError) as context:
            compile_filter("a == 'oops")

        self.assertEqual(context.exception.position, 5)

    def test_compiled_filter_constructed_directly(self) -> None:
        compiled = CompiledFilter(source="a == 1", ast=A_EQ_1)

        self.assertIs(compiled.matches({"a": 1}), True)


class CompiledFilterMatchesTest(unittest.TestCase):
    def test_matches(self) -> None:
        compiled = compile_filter("user.age >= 18 AND user.tags contains 'admin'")

        self.assertIs(compiled.matches({"user": {"age": 30, "tags": ["admin", "dev"]}}), True)
        self.assertIs(compiled.matches({"user": {"age": 17, "tags": ["admin"]}}), False)
        self.assertIs(compiled.matches({"user": {"age": 30, "tags": ["dev"]}}), False)
        self.assertIs(compiled.matches({}), False)

    def test_matches_agrees_with_evaluate(self) -> None:
        source = "NOT (a in [1, 2] OR b == null)"
        compiled = compile_filter(source)
        records = [{"a": 1}, {"a": 3}, {"a": 3, "b": None}, {"a": 3, "b": 0}, {}]

        for record in records:
            with self.subTest(record=record):
                self.assertIs(compiled.matches(record), evaluate(parse(source), record))

    def test_matches_propagates_eval_error(self) -> None:
        compiled = compile_filter("a > 1")

        with self.assertRaises(EvalError):
            compiled.matches({"a": "x"})

    def test_matches_reusable(self) -> None:
        compiled = compile_filter("a == 1")

        self.assertIs(compiled.matches({"a": 1}), True)
        self.assertIs(compiled.matches({"a": 2}), False)
        self.assertIs(compiled.matches({"a": 1}), True)


class CompiledFilterFilterRecordsTest(unittest.TestCase):
    def test_filters_and_preserves_order_and_identity(self) -> None:
        records = [
            {"id": 1, "score": 10},
            {"id": 2, "score": 50},
            {"id": 3},
            {"id": 4, "score": 75},
            {"id": 5, "score": 20},
        ]
        compiled = compile_filter("score > 20")

        result = compiled.filter_records(records)

        self.assertIsInstance(result, list)
        self.assertEqual([r["id"] for r in result], [2, 4])
        self.assertIs(result[0], records[1])
        self.assertIs(result[1], records[3])

    def test_accepts_any_iterable(self) -> None:
        compiled = compile_filter("n == 1 OR n == 3")
        generator = ({"n": n} for n in range(5))

        result = compiled.filter_records(generator)

        self.assertEqual(result, [{"n": 1}, {"n": 3}])

    def test_accepts_mapping_records(self) -> None:
        records = [types.MappingProxyType({"a": 1}), types.MappingProxyType({"a": 2})]

        result = compile_filter("a == 1").filter_records(records)

        self.assertEqual(result, [records[0]])

    def test_empty_input_and_no_matches(self) -> None:
        compiled = compile_filter("a == 1")

        self.assertEqual(compiled.filter_records([]), [])
        self.assertEqual(compiled.filter_records([{"a": 2}, {}]), [])

    def test_all_match(self) -> None:
        records = [{"a": 1}, {"a": 1.0}]

        self.assertEqual(compile_filter("a == 1").filter_records(records), records)

    def test_propagates_eval_error(self) -> None:
        compiled = compile_filter("a > 1")

        with self.assertRaises(EvalError):
            compiled.filter_records([{"a": 2}, {"a": "x"}])


if __name__ == "__main__":
    unittest.main()
