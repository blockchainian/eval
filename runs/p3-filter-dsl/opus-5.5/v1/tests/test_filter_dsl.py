"""Tests for the filter_dsl package, derived solely from SPEC.md."""

from __future__ import annotations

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

T = TokenType


def tok(type_: TokenType, value: str, position: int) -> Token:
    return Token(type_, value, position)


def field(path: str) -> FieldRef:
    return FieldRef(tuple(path.split(".")))


def cmp(path: str, op: str, value: object) -> ComparisonExpr:
    return ComparisonExpr(field(path), op, Literal(value))


def in_list(path: str, *values: object) -> ComparisonExpr:
    return ComparisonExpr(field(path), "in", ListLiteral(tuple(Literal(v) for v in values)))


def AND(left: object, right: object) -> BinaryExpr:
    return BinaryExpr("AND", left, right)


def OR(left: object, right: object) -> BinaryExpr:
    return BinaryExpr("OR", left, right)


def NOT(operand: object) -> UnaryExpr:
    return UnaryExpr("NOT", operand)


A = cmp("a", "==", 1)
B = cmp("b", "==", 2)
C = cmp("c", "==", 3)
D = cmp("d", "==", 4)


# ---------------------------------------------------------------------------
# Public surface
# ---------------------------------------------------------------------------


class TestPublicApi(unittest.TestCase):
    def test_all_exports(self) -> None:
        expected = {
            "FilterError", "LexError", "ParseError", "EvalError", "TokenType", "Token",
            "tokenize", "FieldRef", "Literal", "ListLiteral", "ComparisonExpr",
            "UnaryExpr", "BinaryExpr", "Expr", "parse", "evaluate", "CompiledFilter",
            "compile_filter",
        }
        self.assertTrue(expected.issubset(set(filter_dsl.__all__)))
        for name in expected:
            self.assertTrue(hasattr(filter_dsl, name), name)

    def test_token_type_members(self) -> None:
        names = [
            "IDENT", "STRING", "NUMBER", "BOOL", "NULL", "LPAREN", "RPAREN", "LBRACKET",
            "RBRACKET", "COMMA", "DOT", "EQ", "NEQ", "LT", "LTE", "GT", "GTE", "AND",
            "OR", "NOT", "IN", "CONTAINS", "EOF",
        ]
        self.assertEqual({m.name for m in TokenType}, set(names))
        for name in names:
            self.assertEqual(TokenType[name].value, name)

    def test_error_hierarchy_and_attributes(self) -> None:
        for cls in (LexError, ParseError, EvalError):
            self.assertTrue(issubclass(cls, FilterError))
        self.assertTrue(issubclass(FilterError, Exception))

        lex = LexError("bad char", 3)
        self.assertEqual(lex.message, "bad char")
        self.assertEqual(lex.position, 3)

        perr = ParseError("unexpected", 7)
        self.assertEqual(perr.message, "unexpected")
        self.assertEqual(perr.position, 7)

        ev = EvalError("type mismatch")
        self.assertEqual(ev.message, "type mismatch")

    def test_token_is_frozen(self) -> None:
        t = Token(T.IDENT, "x", 0)
        with self.assertRaises(dataclasses.FrozenInstanceError):
            t.value = "y"  # type: ignore[misc]

    def test_ast_nodes_are_frozen(self) -> None:
        node = parse("NOT a == 1 AND b in [1]")
        with self.assertRaises(dataclasses.FrozenInstanceError):
            node.operator = "OR"  # type: ignore[misc]
        with self.assertRaises(dataclasses.FrozenInstanceError):
            node.left.operator = "AND"  # type: ignore[union-attr]
        comparison = node.left.operand  # type: ignore[union-attr]
        with self.assertRaises(dataclasses.FrozenInstanceError):
            comparison.field.path = ("z",)
        with self.assertRaises(dataclasses.FrozenInstanceError):
            comparison.value.value = 2
        lst = node.right.value  # type: ignore[union-attr]
        with self.assertRaises(dataclasses.FrozenInstanceError):
            lst.items = ()


# ---------------------------------------------------------------------------
# Lexer
# ---------------------------------------------------------------------------


class TestLexer(unittest.TestCase):
    def assertTokens(self, source: str, expected: list[Token]) -> None:
        self.assertEqual(tokenize(source), expected)

    def assertLexError(self, source: str, position: int) -> None:
        with self.assertRaises(LexError) as ctx:
            tokenize(source)
        self.assertEqual(ctx.exception.position, position, source)
        self.assertIsInstance(ctx.exception.message, str)

    # --- basics ---

    def test_empty_source(self) -> None:
        self.assertTokens("", [tok(T.EOF, "", 0)])

    def test_whitespace_only(self) -> None:
        self.assertTokens("   ", [tok(T.EOF, "", 3)])

    def test_all_whitespace_kinds_skipped(self) -> None:
        self.assertTokens(" \t\na\r\n", [tok(T.IDENT, "a", 3), tok(T.EOF, "", 6)])

    def test_identifiers(self) -> None:
        self.assertTokens(
            "foo_1 _bar Baz9 _",
            [
                tok(T.IDENT, "foo_1", 0),
                tok(T.IDENT, "_bar", 6),
                tok(T.IDENT, "Baz9", 11),
                tok(T.IDENT, "_", 16),
                tok(T.EOF, "", 17),
            ],
        )

    def test_punctuation(self) -> None:
        self.assertTokens(
            "()[],.",
            [
                tok(T.LPAREN, "(", 0),
                tok(T.RPAREN, ")", 1),
                tok(T.LBRACKET, "[", 2),
                tok(T.RBRACKET, "]", 3),
                tok(T.COMMA, ",", 4),
                tok(T.DOT, ".", 5),
                tok(T.EOF, "", 6),
            ],
        )

    def test_comparison_operators(self) -> None:
        self.assertTokens(
            "== != < <= > >=",
            [
                tok(T.EQ, "==", 0),
                tok(T.NEQ, "!=", 3),
                tok(T.LT, "<", 6),
                tok(T.LTE, "<=", 8),
                tok(T.GT, ">", 11),
                tok(T.GTE, ">=", 13),
                tok(T.EOF, "", 15),
            ],
        )

    def test_operators_without_whitespace(self) -> None:
        self.assertTokens(
            "a<=1",
            [tok(T.IDENT, "a", 0), tok(T.LTE, "<=", 1), tok(T.NUMBER, "1", 3), tok(T.EOF, "", 4)],
        )
        self.assertTokens(
            "a<1",
            [tok(T.IDENT, "a", 0), tok(T.LT, "<", 1), tok(T.NUMBER, "1", 2), tok(T.EOF, "", 3)],
        )
        self.assertTokens(
            "a>=-1",
            [tok(T.IDENT, "a", 0), tok(T.GTE, ">=", 1), tok(T.NUMBER, "-1", 3), tok(T.EOF, "", 5)],
        )
        self.assertTokens(
            "x!='y'",
            [tok(T.IDENT, "x", 0), tok(T.NEQ, "!=", 1), tok(T.STRING, "y", 3), tok(T.EOF, "", 6)],
        )

    def test_keywords_uppercase(self) -> None:
        self.assertTokens(
            "AND OR NOT IN CONTAINS",
            [
                tok(T.AND, "AND", 0),
                tok(T.OR, "OR", 4),
                tok(T.NOT, "NOT", 7),
                tok(T.IN, "IN", 11),
                tok(T.CONTAINS, "CONTAINS", 14),
                tok(T.EOF, "", 22),
            ],
        )

    def test_keywords_case_insensitive_preserve_text(self) -> None:
        self.assertTokens(
            "and Or nOt in contains",
            [
                tok(T.AND, "and", 0),
                tok(T.OR, "Or", 4),
                tok(T.NOT, "nOt", 7),
                tok(T.IN, "in", 11),
                tok(T.CONTAINS, "contains", 14),
                tok(T.EOF, "", 22),
            ],
        )

    def test_bool_normalized_lowercase(self) -> None:
        self.assertTokens(
            "true FALSE True",
            [
                tok(T.BOOL, "true", 0),
                tok(T.BOOL, "false", 5),
                tok(T.BOOL, "true", 11),
                tok(T.EOF, "", 15),
            ],
        )

    def test_null_normalized(self) -> None:
        self.assertTokens(
            "null NULL Null",
            [
                tok(T.NULL, "null", 0),
                tok(T.NULL, "null", 5),
                tok(T.NULL, "null", 10),
                tok(T.EOF, "", 14),
            ],
        )

    def test_keyword_prefixes_are_identifiers(self) -> None:
        self.assertTokens(
            "andy order notes inside contains_x truely nullable",
            [
                tok(T.IDENT, "andy", 0),
                tok(T.IDENT, "order", 5),
                tok(T.IDENT, "notes", 11),
                tok(T.IDENT, "inside", 17),
                tok(T.IDENT, "contains_x", 24),
                tok(T.IDENT, "truely", 35),
                tok(T.IDENT, "nullable", 42),
                tok(T.EOF, "", 50),
            ],
        )

    def test_dotted_path(self) -> None:
        self.assertTokens(
            "a.b.c",
            [
                tok(T.IDENT, "a", 0),
                tok(T.DOT, ".", 1),
                tok(T.IDENT, "b", 2),
                tok(T.DOT, ".", 3),
                tok(T.IDENT, "c", 4),
                tok(T.EOF, "", 5),
            ],
        )

    # --- numbers ---

    def test_numbers(self) -> None:
        self.assertTokens(
            "0 42 -7 3.14 -0.5",
            [
                tok(T.NUMBER, "0", 0),
                tok(T.NUMBER, "42", 2),
                tok(T.NUMBER, "-7", 5),
                tok(T.NUMBER, "3.14", 8),
                tok(T.NUMBER, "-0.5", 13),
                tok(T.EOF, "", 17),
            ],
        )

    def test_negative_number_after_operator(self) -> None:
        self.assertTokens(
            "x==-3",
            [tok(T.IDENT, "x", 0), tok(T.EQ, "==", 1), tok(T.NUMBER, "-3", 3), tok(T.EOF, "", 5)],
        )

    # --- strings ---

    def test_double_quoted_string(self) -> None:
        self.assertTokens('"hello"', [tok(T.STRING, "hello", 0), tok(T.EOF, "", 7)])

    def test_single_quoted_string(self) -> None:
        self.assertTokens("'hello'", [tok(T.STRING, "hello", 0), tok(T.EOF, "", 7)])

    def test_empty_strings(self) -> None:
        self.assertTokens('""', [tok(T.STRING, "", 0), tok(T.EOF, "", 2)])
        self.assertTokens("''", [tok(T.STRING, "", 0), tok(T.EOF, "", 2)])

    def test_string_position_is_opening_quote(self) -> None:
        self.assertTokens(
            'x == "a b"',
            [
                tok(T.IDENT, "x", 0),
                tok(T.EQ, "==", 2),
                tok(T.STRING, "a b", 5),
                tok(T.EOF, "", 10),
            ],
        )

    def test_string_keyword_content_stays_string(self) -> None:
        self.assertTokens('"AND"', [tok(T.STRING, "AND", 0), tok(T.EOF, "", 5)])

    def test_other_quote_inside_string(self) -> None:
        self.assertTokens('"it\'s"', [tok(T.STRING, "it's", 0), tok(T.EOF, "", 6)])
        self.assertTokens("'say \"hi\"'", [tok(T.STRING, 'say "hi"', 0), tok(T.EOF, "", 10)])

    def test_escape_backslash(self) -> None:
        self.assertTokens(r'"a\\b"', [tok(T.STRING, "a\\b", 0), tok(T.EOF, "", 6)])

    def test_escape_double_quote(self) -> None:
        self.assertTokens(r'"say \"hi\""', [tok(T.STRING, 'say "hi"', 0), tok(T.EOF, "", 12)])

    def test_escape_single_quote(self) -> None:
        self.assertTokens(r"'it\'s'", [tok(T.STRING, "it's", 0), tok(T.EOF, "", 7)])

    def test_escape_quotes_in_other_quote_style(self) -> None:
        self.assertTokens(r"'\"'", [tok(T.STRING, '"', 0), tok(T.EOF, "", 4)])
        self.assertTokens(r'"\'"', [tok(T.STRING, "'", 0), tok(T.EOF, "", 4)])

    def test_escape_newline_and_tab(self) -> None:
        self.assertTokens(
            r'"line1\nline2\ttab"',
            [tok(T.STRING, "line1\nline2\ttab", 0), tok(T.EOF, "", 19)],
        )
        self.assertTokens(r"'\n\t'", [tok(T.STRING, "\n\t", 0), tok(T.EOF, "", 6)])

    def test_escaped_backslash_then_n_is_not_newline(self) -> None:
        self.assertTokens(r'"\\n"', [tok(T.STRING, "\\n", 0), tok(T.EOF, "", 5)])

    # --- full expressions ---

    def test_full_expression(self) -> None:
        self.assertTokens(
            'user.age >= 18 AND tags contains "vip"',
            [
                tok(T.IDENT, "user", 0),
                tok(T.DOT, ".", 4),
                tok(T.IDENT, "age", 5),
                tok(T.GTE, ">=", 9),
                tok(T.NUMBER, "18", 12),
                tok(T.AND, "AND", 15),
                tok(T.IDENT, "tags", 19),
                tok(T.CONTAINS, "contains", 24),
                tok(T.STRING, "vip", 33),
                tok(T.EOF, "", 38),
            ],
        )

    def test_list_expression(self) -> None:
        self.assertTokens(
            'x in [1, "a", true, null]',
            [
                tok(T.IDENT, "x", 0),
                tok(T.IN, "in", 2),
                tok(T.LBRACKET, "[", 5),
                tok(T.NUMBER, "1", 6),
                tok(T.COMMA, ",", 7),
                tok(T.STRING, "a", 9),
                tok(T.COMMA, ",", 12),
                tok(T.BOOL, "true", 14),
                tok(T.COMMA, ",", 18),
                tok(T.NULL, "null", 20),
                tok(T.RBRACKET, "]", 24),
                tok(T.EOF, "", 25),
            ],
        )

    def test_not_and_parens_expression(self) -> None:
        self.assertTokens(
            "NOT (a != 1.5)",
            [
                tok(T.NOT, "NOT", 0),
                tok(T.LPAREN, "(", 4),
                tok(T.IDENT, "a", 5),
                tok(T.NEQ, "!=", 7),
                tok(T.NUMBER, "1.5", 10),
                tok(T.RPAREN, ")", 13),
                tok(T.EOF, "", 14),
            ],
        )

    # --- errors ---

    def test_unterminated_string(self) -> None:
        self.assertLexError('"abc', 0)
        self.assertLexError("'abc", 0)
        self.assertLexError('x == "abc', 5)
        self.assertLexError("x == 'abc", 5)

    def test_unterminated_string_mismatched_quote(self) -> None:
        self.assertLexError("\"abc'", 0)
        self.assertLexError("'abc\"", 0)

    def test_unterminated_string_escaped_closing_quote(self) -> None:
        self.assertLexError(r'"abc\"', 0)
        self.assertLexError(r"x == 'a\'", 5)

    def test_invalid_escape(self) -> None:
        self.assertLexError(r'"a\qb"', 2)
        self.assertLexError(r'x == "\x"', 6)
        self.assertLexError(r"'ab\r'", 3)
        self.assertLexError(r'"ok\\ \z"', 6)

    def test_lone_equals(self) -> None:
        self.assertLexError("=", 0)
        self.assertLexError("x = 1", 2)
        self.assertLexError("x =1", 2)

    def test_lone_bang(self) -> None:
        self.assertLexError("!", 0)
        self.assertLexError("x ! 1", 2)
        self.assertLexError("!x", 0)
        self.assertLexError("x !", 2)

    def test_lone_minus(self) -> None:
        self.assertLexError("-", 0)
        self.assertLexError("x == -", 5)
        self.assertLexError("x == - 1", 5)
        self.assertLexError("-a", 0)
        self.assertLexError("x == -.5", 5)

    def test_trailing_dot(self) -> None:
        self.assertLexError("3.", 1)
        self.assertLexError("x == 3.", 6)
        self.assertLexError("x == 3.a", 6)
        self.assertLexError("x == -3.", 7)
        self.assertLexError("x == 3. AND y == 1", 6)

    def test_unexpected_characters(self) -> None:
        self.assertLexError("@", 0)
        self.assertLexError("x == 1 & y", 7)
        self.assertLexError("x # 1", 2)
        self.assertLexError("x == 1;", 6)
        self.assertLexError("{a}", 0)
        self.assertLexError("a | b", 2)

    def test_non_ascii_letters_are_unexpected(self) -> None:
        self.assertLexError("é", 0)
        self.assertLexError("naé == 1", 2)


# ---------------------------------------------------------------------------
# Parser
# ---------------------------------------------------------------------------


class TestParser(unittest.TestCase):
    def assertParse(self, source: str, expected: object) -> None:
        self.assertEqual(parse(source), expected)

    def assertParseError(self, source: str, position: int) -> None:
        with self.assertRaises(ParseError) as ctx:
            parse(source)
        self.assertEqual(ctx.exception.position, position, source)
        self.assertIsInstance(ctx.exception.message, str)

    def literal_of(self, source: str) -> object:
        node = parse(source)
        self.assertIsInstance(node, ComparisonExpr)
        self.assertIsInstance(node.value, Literal)
        return node.value.value

    # --- comparisons and literals ---

    def test_simple_comparison(self) -> None:
        self.assertParse("a == 1", ComparisonExpr(FieldRef(("a",)), "==", Literal(1)))

    def test_every_symbol_operator(self) -> None:
        for op in ("==", "!=", "<", "<=", ">", ">="):
            with self.subTest(op=op):
                self.assertParse(f"x {op} 5", cmp("x", op, 5))

    def test_in_and_contains_normalized_lowercase(self) -> None:
        self.assertParse("x IN [1]", in_list("x", 1))
        self.assertParse("x In [1]", in_list("x", 1))
        self.assertParse('x CONTAINS "a"', cmp("x", "contains", "a"))
        self.assertParse('x Contains "a"', cmp("x", "contains", "a"))
        self.assertParse('x contains "a"', cmp("x", "contains", "a"))

    def test_logical_operators_normalized_uppercase(self) -> None:
        self.assertParse(
            "not a == 1 and b == 2 or c == 3",
            OR(AND(NOT(A), B), C),
        )

    def test_int_literal(self) -> None:
        for src, expected in (("x == 1", 1), ("x == 0", 0), ("x == -7", -7), ("x == 42", 42)):
            with self.subTest(src=src):
                value = self.literal_of(src)
                self.assertIs(type(value), int)
                self.assertEqual(value, expected)

    def test_float_literal(self) -> None:
        for src, expected in (("x == 3.14", 3.14), ("x == -0.5", -0.5), ("x == 1.0", 1.0)):
            with self.subTest(src=src):
                value = self.literal_of(src)
                self.assertIs(type(value), float)
                self.assertEqual(value, expected)

    def test_string_literal(self) -> None:
        self.assertEqual(self.literal_of('x == "hi"'), "hi")
        self.assertEqual(self.literal_of("x == 'hi'"), "hi")
        self.assertEqual(self.literal_of(r'x == "a\"b\n"'), 'a"b\n')
        self.assertEqual(self.literal_of('x == ""'), "")

    def test_bool_literals(self) -> None:
        for src, expected in (
            ("x == true", True),
            ("x == false", False),
            ("x == TRUE", True),
            ("x == False", False),
        ):
            with self.subTest(src=src):
                self.assertIs(self.literal_of(src), expected)

    def test_null_literal(self) -> None:
        self.assertIsNone(self.literal_of("x == null"))
        self.assertIsNone(self.literal_of("x == NULL"))

    def test_contains_accepts_any_literal(self) -> None:
        self.assertParse("x contains 1", cmp("x", "contains", 1))
        self.assertParse("x contains true", cmp("x", "contains", True))
        self.assertParse("x contains null", cmp("x", "contains", None))

    # --- dotted field paths ---

    def test_dotted_field_path(self) -> None:
        self.assertParse(
            'user.address.city == "Paris"',
            ComparisonExpr(FieldRef(("user", "address", "city")), "==", Literal("Paris")),
        )

    def test_dotted_field_path_with_whitespace(self) -> None:
        self.assertParse("a . b == 1", ComparisonExpr(FieldRef(("a", "b")), "==", Literal(1)))

    def test_keyword_prefixed_identifier_field(self) -> None:
        self.assertParse("andy == 1", cmp("andy", "==", 1))
        self.assertParse("order.notes != 1", cmp("order.notes", "!=", 1))

    # --- lists ---

    def test_empty_list(self) -> None:
        self.assertParse("x in []", ComparisonExpr(FieldRef(("x",)), "in", ListLiteral(())))

    def test_single_item_list(self) -> None:
        self.assertParse("x in [1]", ComparisonExpr(FieldRef(("x",)), "in", ListLiteral((Literal(1),))))

    def test_mixed_list(self) -> None:
        node = parse('x in [1, "a", true, null, 2.5, -3]')
        self.assertEqual(node, in_list("x", 1, "a", True, None, 2.5, -3))
        types_ = [type(item.value) for item in node.value.items]
        self.assertEqual(types_, [int, str, bool, type(None), float, int])

    def test_list_item_tuple_type(self) -> None:
        node = parse('x in ["a", "b"]')
        self.assertIsInstance(node.value, ListLiteral)
        self.assertIsInstance(node.value.items, tuple)
        self.assertIsInstance(node.field.path, tuple)

    # --- precedence ---

    def test_and_binds_tighter_than_or_right(self) -> None:
        self.assertParse("a == 1 OR b == 2 AND c == 3", OR(A, AND(B, C)))

    def test_and_binds_tighter_than_or_left(self) -> None:
        self.assertParse("a == 1 AND b == 2 OR c == 3", OR(AND(A, B), C))

    def test_not_binds_tighter_than_and(self) -> None:
        self.assertParse("NOT a == 1 AND b == 2", AND(NOT(A), B))
        self.assertParse("a == 1 AND NOT b == 2", AND(A, NOT(B)))

    def test_not_binds_tighter_than_or(self) -> None:
        self.assertParse("NOT a == 1 OR b == 2", OR(NOT(A), B))

    def test_mixed_precedence(self) -> None:
        self.assertParse("a == 1 OR NOT b == 2 AND c == 3", OR(A, AND(NOT(B), C)))
        self.assertParse(
            "a == 1 AND b == 2 OR c == 3 AND d == 4",
            OR(AND(A, B), AND(C, D)),
        )

    # --- associativity ---

    def test_and_left_associative(self) -> None:
        self.assertParse("a == 1 AND b == 2 AND c == 3", AND(AND(A, B), C))

    def test_or_left_associative(self) -> None:
        self.assertParse("a == 1 OR b == 2 OR c == 3", OR(OR(A, B), C))

    def test_long_or_chain_left_associative(self) -> None:
        self.assertParse(
            "a == 1 OR b == 2 OR c == 3 OR d == 4",
            OR(OR(OR(A, B), C), D),
        )

    # --- parentheses ---

    def test_parens_override_precedence(self) -> None:
        self.assertParse("(a == 1 OR b == 2) AND c == 3", AND(OR(A, B), C))

    def test_parens_override_associativity(self) -> None:
        self.assertParse("a == 1 AND (b == 2 AND c == 3)", AND(A, AND(B, C)))
        self.assertParse("a == 1 OR (b == 2 OR c == 3)", OR(A, OR(B, C)))

    def test_redundant_nested_parens(self) -> None:
        self.assertParse("((a == 1))", A)
        self.assertParse("(((a == 1)))", A)

    def test_not_over_parens(self) -> None:
        self.assertParse("NOT (a == 1 OR b == 2)", NOT(OR(A, B)))

    def test_deeply_nested(self) -> None:
        self.assertParse(
            "((a == 1 OR (b == 2)) AND NOT (c == 3))",
            AND(OR(A, B), NOT(C)),
        )

    # --- NOT chains ---

    def test_double_not(self) -> None:
        self.assertParse("NOT NOT a == 1", NOT(NOT(A)))

    def test_triple_not_mixed_case(self) -> None:
        self.assertParse("not Not NOT a == 1", NOT(NOT(NOT(A))))

    def test_not_not_with_and(self) -> None:
        self.assertParse("NOT NOT a == 1 AND b == 2", AND(NOT(NOT(A)), B))

    # --- errors: empty and structure ---

    def test_empty_input(self) -> None:
        self.assertParseError("", 0)

    def test_whitespace_only_input(self) -> None:
        self.assertParseError("   ", 3)

    def test_missing_operator(self) -> None:
        self.assertParseError("x", 1)
        self.assertParseError("x 1", 2)
        self.assertParseError("x y == 1", 2)

    def test_field_must_be_identifier(self) -> None:
        self.assertParseError("1 == x", 0)
        self.assertParseError('"a" == x', 0)
        self.assertParseError("true == x", 0)
        self.assertParseError("null == x", 0)
        self.assertParseError("== 1", 0)

    def test_bad_dotted_path(self) -> None:
        self.assertParseError("a.", 2)
        self.assertParseError("a. == 1", 3)
        self.assertParseError(".a == 1", 0)
        self.assertParseError("a..b == 1", 2)

    # --- errors: RHS ---

    def test_missing_rhs(self) -> None:
        self.assertParseError("x ==", 4)
        self.assertParseError("x in", 4)
        self.assertParseError("x contains", 10)
        self.assertParseError("x == )", 5)
        self.assertParseError("x == AND y == 1", 5)

    def test_list_rhs_for_scalar_operator(self) -> None:
        self.assertParseError("x == [1]", 5)
        self.assertParseError("x < [1]", 4)
        self.assertParseError("x contains [1]", 11)
        self.assertParseError("x != []", 5)

    def test_scalar_rhs_for_in(self) -> None:
        self.assertParseError("x in 1", 5)
        self.assertParseError('x in "a"', 5)
        self.assertParseError("x in null", 5)

    def test_field_rhs_rejected(self) -> None:
        self.assertParseError("x == y", 5)

    def test_non_literal_list_item(self) -> None:
        self.assertParseError("x in [y]", 6)
        self.assertParseError("x in [[1]]", 6)
        self.assertParseError("x in [1 2]", 8)

    def test_trailing_comma_in_list(self) -> None:
        self.assertParseError("x in [1,]", 8)
        self.assertParseError("x in [,]", 6)
        self.assertParseError("x in [1,,2]", 8)

    def test_unclosed_bracket(self) -> None:
        self.assertParseError("x in [1, 2", 10)
        self.assertParseError("x in [", 6)
        self.assertParseError("x in [1", 7)

    # --- errors: parens ---

    def test_unclosed_paren(self) -> None:
        self.assertParseError("(a == 1", 7)
        self.assertParseError("((a == 1)", 9)
        self.assertParseError("(", 1)

    def test_empty_parens(self) -> None:
        self.assertParseError("()", 1)

    # --- errors: trailing / dangling ---

    def test_trailing_tokens(self) -> None:
        self.assertParseError("a == 1 b == 2", 7)
        self.assertParseError("a == 1 2", 7)
        self.assertParseError("a == 1)", 6)
        self.assertParseError("a == 1 NOT b == 2", 7)
        self.assertParseError("x == 1 == 2", 7)

    def test_dangling_boolean_operator(self) -> None:
        self.assertParseError("a == 1 AND", 10)
        self.assertParseError("a == 1 OR", 9)
        self.assertParseError("NOT", 3)
        self.assertParseError("AND a == 1", 0)
        self.assertParseError("a == 1 AND OR b == 2", 11)

    # --- lexer errors surface through parse ---

    def test_lex_error_propagates(self) -> None:
        with self.assertRaises(LexError) as ctx:
            parse("x = 1")
        self.assertEqual(ctx.exception.position, 2)

    def test_lexing_happens_before_parsing(self) -> None:
        with self.assertRaises(LexError) as ctx:
            parse(") @")
        self.assertEqual(ctx.exception.position, 2)


# ---------------------------------------------------------------------------
# Evaluator
# ---------------------------------------------------------------------------


RECORD: dict[str, object] = {
    "name": "Alice",
    "age": 30,
    "score": 4.5,
    "active": True,
    "deleted": False,
    "nickname": None,
    "count": 1,
    "zero": 0,
    "fone": 1.0,
    "tags": ["vip", "beta"],
    "user": {"address": {"city": "Paris", "zip": None}, "id": 7},
}


class EvalCase(unittest.TestCase):
    def ev(self, source: str, record: object = None) -> bool:
        result = evaluate(parse(source), RECORD if record is None else record)
        self.assertIsInstance(result, bool, source)
        return result

    def assertTrueExpr(self, source: str, record: object = None) -> None:
        self.assertIs(self.ev(source, record), True, source)

    def assertFalseExpr(self, source: str, record: object = None) -> None:
        self.assertIs(self.ev(source, record), False, source)

    def assertEvalError(self, source: str, record: object = None) -> None:
        with self.assertRaises(EvalError, msg=source) as ctx:
            evaluate(parse(source), RECORD if record is None else record)
        self.assertIsInstance(ctx.exception.message, str)


class TestFieldResolution(EvalCase):
    def test_top_level(self) -> None:
        self.assertTrueExpr('name == "Alice"')

    def test_nested_lookup(self) -> None:
        self.assertTrueExpr('user.address.city == "Paris"')
        self.assertTrueExpr("user.id == 7")
        self.assertTrueExpr("user.address.zip == null")

    def test_missing_nested_key(self) -> None:
        self.assertFalseExpr("user.address.country == null")
        self.assertTrueExpr("user.address.country != null")

    def test_traversal_through_non_mapping_is_missing(self) -> None:
        self.assertFalseExpr('user.address.city.x == "a"')
        self.assertTrueExpr('user.address.city.x != "a"')
        self.assertFalseExpr('name.first == "A"')
        self.assertFalseExpr("tags.x == 1")
        self.assertFalseExpr("nickname.x == null")
        self.assertFalseExpr("age.x < 1")

    def test_any_mapping_type_is_traversed(self) -> None:
        record = types.MappingProxyType({"a": types.MappingProxyType({"b": 1})})
        self.assertTrueExpr("a.b == 1", record)
        self.assertFalseExpr("a.c == 1", record)

    def test_present_dict_value_is_not_null(self) -> None:
        self.assertFalseExpr("user == null")
        self.assertTrueExpr("user != null")


class TestMissingVsNull(EvalCase):
    def test_missing_equality(self) -> None:
        self.assertFalseExpr("missing == null")
        self.assertTrueExpr("missing != null")
        self.assertFalseExpr("missing == 1")
        self.assertTrueExpr("missing != 1")
        self.assertFalseExpr('missing == ""')
        self.assertFalseExpr("missing == false")

    def test_missing_ordering_is_false_not_error(self) -> None:
        for op in ("<", "<=", ">", ">="):
            with self.subTest(op=op):
                self.assertFalseExpr(f"missing {op} 1")
                self.assertFalseExpr(f'missing {op} "x"')
                self.assertFalseExpr(f"missing {op} true")
                self.assertFalseExpr(f"missing {op} null")

    def test_missing_membership_and_containment(self) -> None:
        self.assertFalseExpr("missing in [null]")
        self.assertFalseExpr("missing in []")
        self.assertFalseExpr('missing contains "a"')
        self.assertFalseExpr("missing contains 1")

    def test_not_missing(self) -> None:
        self.assertTrueExpr("NOT missing == 1")

    def test_null_value_equality(self) -> None:
        self.assertTrueExpr("nickname == null")
        self.assertFalseExpr("nickname != null")
        self.assertFalseExpr("nickname == 0")
        self.assertFalseExpr("nickname == false")
        self.assertFalseExpr('nickname == ""')
        self.assertTrueExpr('nickname != "x"')

    def test_null_literal_does_not_match_falsy_values(self) -> None:
        self.assertFalseExpr("deleted == null")
        self.assertFalseExpr("zero == null")
        self.assertTrueExpr("zero != null")

    def test_null_value_membership(self) -> None:
        self.assertTrueExpr("nickname in [null]")
        self.assertFalseExpr('nickname in [0, false, ""]')

    def test_null_value_ordering_and_contains_raise(self) -> None:
        self.assertEvalError("nickname < 1")
        self.assertEvalError('nickname >= "a"')
        self.assertEvalError('nickname contains "a"')


class TestStrictEquality(EvalCase):
    def test_true_is_not_one(self) -> None:
        self.assertTrueExpr("active == true")
        self.assertFalseExpr("active == 1")
        self.assertFalseExpr("active == 1.0")
        self.assertTrueExpr("active != 1")
        self.assertTrueExpr("active != 1.0")

    def test_false_is_not_zero(self) -> None:
        self.assertTrueExpr("deleted == false")
        self.assertFalseExpr("deleted == 0")
        self.assertFalseExpr("deleted == 0.0")
        self.assertTrueExpr("deleted != 0")

    def test_int_field_vs_bool_literal(self) -> None:
        self.assertFalseExpr("count == true")
        self.assertTrueExpr("count != true")
        self.assertFalseExpr("zero == false")
        self.assertTrueExpr("zero != false")

    def test_float_field_vs_bool_literal(self) -> None:
        self.assertFalseExpr("fone == true")
        self.assertTrueExpr("fone == 1")

    def test_int_float_numeric_equality(self) -> None:
        self.assertTrueExpr("count == 1")
        self.assertTrueExpr("count == 1.0")
        self.assertFalseExpr("count != 1.0")
        self.assertTrueExpr("zero == 0.0")
        self.assertTrueExpr("score == 4.5")
        self.assertFalseExpr("score == 4")

    def test_bool_equality_between_bools(self) -> None:
        self.assertFalseExpr("active == false")
        self.assertTrueExpr("active != false")

    def test_cross_type_equality_is_false_not_error(self) -> None:
        self.assertFalseExpr("name == 1")
        self.assertFalseExpr('age == "30"')
        self.assertTrueExpr('age != "30"')
        self.assertFalseExpr('tags == "vip"')

    def test_string_equality_case_sensitive(self) -> None:
        self.assertFalseExpr('name == "alice"')
        self.assertTrueExpr('name != "alice"')


class TestOrdering(EvalCase):
    def test_int_ordering(self) -> None:
        self.assertTrueExpr("age > 18")
        self.assertFalseExpr("age < 18")
        self.assertTrueExpr("age >= 30")
        self.assertTrueExpr("age <= 30")
        self.assertFalseExpr("age < 30")
        self.assertFalseExpr("age > 30")
        self.assertTrueExpr("age > -1")

    def test_mixed_int_float_ordering(self) -> None:
        self.assertTrueExpr("age > 29.5")
        self.assertFalseExpr("age < 29.5")
        self.assertTrueExpr("score < 5")
        self.assertTrueExpr("score >= 4.5")
        self.assertFalseExpr("score > 4.5")

    def test_string_ordering(self) -> None:
        self.assertTrueExpr('name < "Bob"')
        self.assertFalseExpr('name > "Alice"')
        self.assertTrueExpr('name >= "Alice"')
        self.assertTrueExpr('name <= "Alice"')
        self.assertFalseExpr('name <= "Al"')
        self.assertTrueExpr('name > "Al"')
        self.assertTrueExpr('name < "alice"')

    def test_int_vs_str_raises(self) -> None:
        self.assertEvalError('age < "30"')
        self.assertEvalError("name > 1")

    def test_bool_ordering_raises(self) -> None:
        self.assertEvalError("active > 0")
        self.assertEvalError("age > true")
        self.assertEvalError("active < true")
        self.assertEvalError("count >= false")
        self.assertEvalError('active <= "a"')

    def test_none_ordering_raises(self) -> None:
        self.assertEvalError("nickname < 1")
        self.assertEvalError("age < null")
        self.assertEvalError('name < null')
        self.assertEvalError("nickname <= null")

    def test_container_ordering_raises(self) -> None:
        self.assertEvalError("tags < 1")
        self.assertEvalError('tags > "a"')
        self.assertEvalError("user > 1")


class TestMembership(EvalCase):
    def test_in_numbers(self) -> None:
        self.assertTrueExpr("age in [1, 30]")
        self.assertTrueExpr("age in [30.0]")
        self.assertFalseExpr("age in [1, 2]")
        self.assertFalseExpr("age in []")

    def test_in_strings(self) -> None:
        self.assertTrueExpr('name in ["Alice", "Bob"]')
        self.assertFalseExpr('name in ["alice"]')
        self.assertFalseExpr('age in ["30"]')

    def test_in_strict_bool(self) -> None:
        self.assertFalseExpr("active in [1]")
        self.assertFalseExpr("active in [1.0]")
        self.assertTrueExpr("active in [true]")
        self.assertFalseExpr("count in [true]")
        self.assertFalseExpr("zero in [false]")
        self.assertFalseExpr("deleted in [0, null]")
        self.assertTrueExpr("deleted in [false]")

    def test_in_null(self) -> None:
        self.assertTrueExpr("nickname in [1, null]")
        self.assertFalseExpr("nickname in [1, 2]")

    def test_in_with_container_field_is_false(self) -> None:
        self.assertFalseExpr('tags in ["vip"]')


class TestContainment(EvalCase):
    def test_string_contains_substring(self) -> None:
        self.assertTrueExpr('name contains "lic"')
        self.assertTrueExpr('name contains "Alice"')
        self.assertTrueExpr('name contains ""')
        self.assertFalseExpr('name contains "xyz"')
        self.assertFalseExpr('name contains "alice"')

    def test_string_contains_non_string_raises(self) -> None:
        self.assertEvalError("name contains 1")
        self.assertEvalError("name contains 1.5")
        self.assertEvalError("name contains true")
        self.assertEvalError("name contains null")

    def test_list_contains(self) -> None:
        record = {"xs": [1, 2.5, "a", None]}
        self.assertTrueExpr("xs contains 1", record)
        self.assertTrueExpr("xs contains 1.0", record)
        self.assertTrueExpr("xs contains 2.5", record)
        self.assertTrueExpr('xs contains "a"', record)
        self.assertTrueExpr("xs contains null", record)
        self.assertFalseExpr("xs contains true", record)
        self.assertFalseExpr('xs contains "b"', record)
        self.assertFalseExpr('xs contains "A"', record)

    def test_list_contains_strict_bool(self) -> None:
        record = {"flags": [True, False]}
        self.assertTrueExpr("flags contains true", record)
        self.assertTrueExpr("flags contains false", record)
        self.assertFalseExpr("flags contains 1", record)
        self.assertFalseExpr("flags contains 0", record)
        self.assertFalseExpr("flags contains 1.0", record)

    def test_list_contains_does_not_match_substrings(self) -> None:
        self.assertTrueExpr('tags contains "vip"')
        self.assertFalseExpr('tags contains "vi"')

    def test_tuple_contains(self) -> None:
        record = {"t": (0, "x")}
        self.assertTrueExpr("t contains 0", record)
        self.assertTrueExpr("t contains 0.0", record)
        self.assertFalseExpr("t contains false", record)
        self.assertTrueExpr('t contains "x"', record)
        self.assertFalseExpr('t contains "y"', record)

    def test_empty_list_contains(self) -> None:
        self.assertFalseExpr("xs contains 1", {"xs": []})
        self.assertFalseExpr("xs contains null", {"xs": ()})

    def test_invalid_field_types_raise(self) -> None:
        self.assertEvalError("age contains 1")
        self.assertEvalError("score contains 4.5")
        self.assertEvalError("active contains true")
        self.assertEvalError('nickname contains "a"')
        self.assertEvalError('user contains "id"')


class TestBooleanLogic(EvalCase):
    REC = {"a": 2, "b": 5}

    def test_not(self) -> None:
        self.assertFalseExpr("NOT a == 2", self.REC)
        self.assertTrueExpr("NOT a == 1", self.REC)
        self.assertTrueExpr("NOT NOT a == 2", self.REC)

    def test_and_or_truth_tables(self) -> None:
        self.assertTrueExpr("a == 2 AND b == 5", self.REC)
        self.assertFalseExpr("a == 2 AND b == 6", self.REC)
        self.assertFalseExpr("a == 1 AND b == 5", self.REC)
        self.assertTrueExpr("a == 1 OR b == 5", self.REC)
        self.assertTrueExpr("a == 2 OR b == 6", self.REC)
        self.assertFalseExpr("a == 1 OR b == 6", self.REC)

    def test_precedence_affects_result(self) -> None:
        # OR(a==2, AND(b==6, a==1)) -> True; AND(OR(a==2, b==6), a==1) would be False.
        self.assertTrueExpr("a == 2 OR b == 6 AND a == 1", self.REC)
        self.assertFalseExpr("(a == 2 OR b == 6) AND a == 1", self.REC)
        # AND(NOT a==1, b==6) -> False; NOT(AND(a==1, b==6)) would be True.
        self.assertFalseExpr("NOT a == 1 AND b == 6", self.REC)
        self.assertTrueExpr("NOT (a == 1 AND b == 6)", self.REC)

    def test_and_short_circuit_skips_rhs_error(self) -> None:
        self.assertFalseExpr('a == 1 AND b < "x"', self.REC)
        self.assertFalseExpr('a == 1 AND b contains "x"', self.REC)

    def test_and_evaluates_rhs_when_lhs_true(self) -> None:
        self.assertEvalError('a == 2 AND b < "x"', self.REC)
        self.assertEvalError('a == 2 AND b contains "x"', self.REC)

    def test_or_short_circuit_skips_rhs_error(self) -> None:
        self.assertTrueExpr('a == 2 OR b < "x"', self.REC)
        self.assertTrueExpr('a == 2 OR b contains "x"', self.REC)

    def test_or_evaluates_rhs_when_lhs_false(self) -> None:
        self.assertEvalError('a == 1 OR b < "x"', self.REC)
        self.assertEvalError('a == 1 OR b contains "x"', self.REC)

    def test_left_operand_is_evaluated_first(self) -> None:
        self.assertEvalError('b < "x" AND a == 1', self.REC)
        self.assertEvalError('b < "x" OR a == 2', self.REC)

    def test_short_circuit_in_chains_and_groups(self) -> None:
        self.assertFalseExpr('a == 1 AND b < "x" AND b > "y"', self.REC)
        self.assertTrueExpr('a == 2 OR b < "x" OR b > "y"', self.REC)
        self.assertFalseExpr('a == 1 AND (b < "x" OR b > "y")', self.REC)
        self.assertTrueExpr('a == 2 OR (b < "x" AND b > "y")', self.REC)
        self.assertTrueExpr('NOT a == 2 OR a == 2 OR b < "x"', self.REC)

    def test_not_propagates_error(self) -> None:
        self.assertEvalError('NOT b < "x"', self.REC)

    def test_evaluate_on_hand_built_ast(self) -> None:
        expr = BinaryExpr(
            "AND",
            ComparisonExpr(FieldRef(("a",)), "==", Literal(2)),
            UnaryExpr("NOT", ComparisonExpr(FieldRef(("b",)), "in", ListLiteral((Literal(1),)))),
        )
        self.assertIs(evaluate(expr, self.REC), True)


# ---------------------------------------------------------------------------
# compile_filter / CompiledFilter
# ---------------------------------------------------------------------------


class TestCompiledFilter(unittest.TestCase):
    RECORDS = [
        {"name": "Alice", "age": 30, "tags": ["vip"]},
        {"name": "Bob", "age": 17, "tags": []},
        {"name": "Carol", "age": 45, "tags": ["vip", "beta"]},
        {"name": "Dave"},
    ]

    def test_compile_fields(self) -> None:
        source = "age >= 18 AND tags contains 'vip'"
        compiled = compile_filter(source)
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, source)
        self.assertEqual(compiled.ast, parse(source))
        self.assertEqual(
            compiled.ast,
            AND(cmp("age", ">=", 18), cmp("tags", "contains", "vip")),
        )

    def test_compiled_filter_is_frozen(self) -> None:
        compiled = compile_filter("a == 1")
        with self.assertRaises(dataclasses.FrozenInstanceError):
            compiled.source = "b == 2"  # type: ignore[misc]

    def test_compiled_filter_equality(self) -> None:
        self.assertEqual(compile_filter("a == 1"), CompiledFilter("a == 1", parse("a == 1")))

    def test_direct_construction(self) -> None:
        compiled = CompiledFilter(source="a == 1", ast=A)
        self.assertIs(compiled.matches({"a": 1}), True)
        self.assertIs(compiled.matches({"a": 2}), False)

    def test_matches(self) -> None:
        compiled = compile_filter("age >= 18")
        self.assertIs(compiled.matches(self.RECORDS[0]), True)
        self.assertIs(compiled.matches(self.RECORDS[1]), False)
        self.assertIs(compiled.matches(self.RECORDS[3]), False)

    def test_matches_agrees_with_evaluate(self) -> None:
        compiled = compile_filter("NOT tags contains 'vip' OR age > 40")
        for record in self.RECORDS:
            with self.subTest(record=record):
                self.assertEqual(compiled.matches(record), evaluate(compiled.ast, record))

    def test_matches_propagates_eval_error(self) -> None:
        compiled = compile_filter('age < "x"')
        with self.assertRaises(EvalError):
            compiled.matches({"age": 1})

    def test_filter_records_keeps_order_and_identity(self) -> None:
        compiled = compile_filter("age >= 18")
        result = compiled.filter_records(self.RECORDS)
        self.assertIsInstance(result, list)
        self.assertEqual(len(result), 2)
        self.assertIs(result[0], self.RECORDS[0])
        self.assertIs(result[1], self.RECORDS[2])

    def test_filter_records_accepts_any_iterable(self) -> None:
        compiled = compile_filter("tags contains 'vip'")
        result = compiled.filter_records(r for r in self.RECORDS)
        self.assertEqual([r["name"] for r in result], ["Alice", "Carol"])
        result = compiled.filter_records(tuple(self.RECORDS))
        self.assertEqual([r["name"] for r in result], ["Alice", "Carol"])

    def test_filter_records_with_missing_and_not(self) -> None:
        compiled = compile_filter("age != 30")
        self.assertEqual(
            [r["name"] for r in compiled.filter_records(self.RECORDS)],
            ["Bob", "Carol", "Dave"],
        )

    def test_filter_records_empty(self) -> None:
        compiled = compile_filter("age >= 18")
        self.assertEqual(compiled.filter_records([]), [])
        self.assertEqual(compile_filter("age > 100").filter_records(self.RECORDS), [])

    def test_filter_records_propagates_eval_error(self) -> None:
        compiled = compile_filter('age < "x"')
        with self.assertRaises(EvalError):
            compiled.filter_records(self.RECORDS)

    def test_filter_records_short_circuit_avoids_error(self) -> None:
        compiled = compile_filter('age > 100 AND name > 1')
        self.assertEqual(compiled.filter_records(self.RECORDS), [])

    def test_compile_parse_error(self) -> None:
        with self.assertRaises(ParseError) as ctx:
            compile_filter("x in [1,]")
        self.assertEqual(ctx.exception.position, 8)

    def test_compile_lex_error(self) -> None:
        with self.assertRaises(LexError) as ctx:
            compile_filter("x == 'abc")
        self.assertEqual(ctx.exception.position, 5)

    def test_compile_errors_are_filter_errors(self) -> None:
        with self.assertRaises(FilterError):
            compile_filter("")
        with self.assertRaises(FilterError):
            compile_filter("x ! 1")


if __name__ == "__main__":
    unittest.main()
