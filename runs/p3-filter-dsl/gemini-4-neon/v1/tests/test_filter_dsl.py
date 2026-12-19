"""Comprehensive unit tests for the filter_dsl package."""

from __future__ import annotations

from dataclasses import FrozenInstanceError
from types import MappingProxyType
import unittest

import filter_dsl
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


class TestErrorsAndExports(unittest.TestCase):
    """Tests for public exports and exception hierarchy."""

    def test_public_exports_all(self) -> None:
        expected_exports = {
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

        self.assertEqual(set(filter_dsl.__all__), expected_exports)
        for name in expected_exports:
            self.assertTrue(hasattr(filter_dsl, name), f"Missing export: {name}")

    def test_exception_hierarchy_and_attributes(self) -> None:
        self.assertTrue(issubclass(FilterError, Exception))
        self.assertTrue(issubclass(LexError, FilterError))
        self.assertTrue(issubclass(ParseError, FilterError))
        self.assertTrue(issubclass(EvalError, FilterError))

        lex_err = LexError("unexpected char", 7)
        self.assertEqual(lex_err.message, "unexpected char")
        self.assertEqual(lex_err.position, 7)

        parse_err = ParseError("expected value", 12)
        self.assertEqual(parse_err.message, "expected value")
        self.assertEqual(parse_err.position, 12)

        eval_err = EvalError("invalid comparison")
        self.assertEqual(eval_err.message, "invalid comparison")


class TestLexer(unittest.TestCase):
    """Tests for tokenizing filter expressions."""

    def test_all_token_types_defined(self) -> None:
        expected_types = {
            "IDENT",
            "STRING",
            "NUMBER",
            "BOOL",
            "NULL",
            "LPAREN",
            "RPAREN",
            "LBRACKET",
            "RBRACKET",
            "COMMA",
            "DOT",
            "EQ",
            "NEQ",
            "LT",
            "LTE",
            "GT",
            "GTE",
            "AND",
            "OR",
            "NOT",
            "IN",
            "CONTAINS",
            "EOF",
        }

        actual_types = {member.name for member in TokenType}
        self.assertEqual(actual_types, expected_types)
        self.assertEqual(len(TokenType), 23)
        for member in TokenType:
            self.assertEqual(member.value, member.name)

    def test_token_is_frozen(self) -> None:
        token = Token(TokenType.IDENT, "name", 0)

        with self.assertRaises(FrozenInstanceError):
            token.value = "other"  # type: ignore[misc]

    def test_empty_and_whitespace_only_source(self) -> None:
        self.assertEqual(tokenize(""), [Token(TokenType.EOF, "", 0)])

        whitespace = " \t\n\r  "
        self.assertEqual(
            tokenize(whitespace),
            [Token(TokenType.EOF, "", len(whitespace))],
        )

    def test_all_operators_and_punctuation(self) -> None:
        source = "( ) [ ] , . == != < <= > >="
        tokens = tokenize(source)

        expected = [
            Token(TokenType.LPAREN, "(", 0),
            Token(TokenType.RPAREN, ")", 2),
            Token(TokenType.LBRACKET, "[", 4),
            Token(TokenType.RBRACKET, "]", 6),
            Token(TokenType.COMMA, ",", 8),
            Token(TokenType.DOT, ".", 10),
            Token(TokenType.EQ, "==", 12),
            Token(TokenType.NEQ, "!=", 15),
            Token(TokenType.LT, "<", 18),
            Token(TokenType.LTE, "<=", 20),
            Token(TokenType.GT, ">", 23),
            Token(TokenType.GTE, ">=", 25),
            Token(TokenType.EOF, "", len(source)),
        ]
        self.assertEqual(tokens, expected)

    def test_identifiers_and_underscores(self) -> None:
        source = "a _x user_123 _0_Z"
        tokens = tokenize(source)

        expected = [
            Token(TokenType.IDENT, "a", 0),
            Token(TokenType.IDENT, "_x", 2),
            Token(TokenType.IDENT, "user_123", 5),
            Token(TokenType.IDENT, "_0_Z", 14),
            Token(TokenType.EOF, "", len(source)),
        ]
        self.assertEqual(tokens, expected)

    def test_case_insensitive_keywords(self) -> None:
        source = "and AND And or OR Or not NOT Not in IN In contains CONTAINS Contains"
        tokens = tokenize(source)

        expected_types = [
            TokenType.AND,
            TokenType.AND,
            TokenType.AND,
            TokenType.OR,
            TokenType.OR,
            TokenType.OR,
            TokenType.NOT,
            TokenType.NOT,
            TokenType.NOT,
            TokenType.IN,
            TokenType.IN,
            TokenType.IN,
            TokenType.CONTAINS,
            TokenType.CONTAINS,
            TokenType.CONTAINS,
            TokenType.EOF,
        ]
        self.assertEqual([t.type for t in tokens], expected_types)
        self.assertEqual(tokens[-1], Token(TokenType.EOF, "", len(source)))

    def test_bool_and_null_normalization(self) -> None:
        source = "true TRUE True false FALSE False null NULL Null"
        tokens = tokenize(source)

        expected = [
            Token(TokenType.BOOL, "true", 0),
            Token(TokenType.BOOL, "true", 5),
            Token(TokenType.BOOL, "true", 10),
            Token(TokenType.BOOL, "false", 15),
            Token(TokenType.BOOL, "false", 21),
            Token(TokenType.BOOL, "false", 27),
            Token(TokenType.NULL, "null", 33),
            Token(TokenType.NULL, "null", 38),
            Token(TokenType.NULL, "null", 43),
            Token(TokenType.EOF, "", len(source)),
        ]
        self.assertEqual(tokens, expected)

    def test_identifier_containing_keyword_prefix_is_ident(self) -> None:
        source = "android order nothing info true_value nullable"
        tokens = tokenize(source)

        self.assertEqual(
            [(t.type, t.value) for t in tokens[:-1]],
            [
                (TokenType.IDENT, "android"),
                (TokenType.IDENT, "order"),
                (TokenType.IDENT, "nothing"),
                (TokenType.IDENT, "info"),
                (TokenType.IDENT, "true_value"),
                (TokenType.IDENT, "nullable"),
            ],
        )

    def test_strings_single_and_double_quoted_with_escapes(self) -> None:
        first_part = r'"hello \"world\" \\ \n\t\'"'
        second_part = r"'it\'s \"ok\" \\ \n\t'"
        source = first_part + " " + second_part
        tokens = tokenize(source)

        self.assertEqual(len(tokens), 3)
        self.assertEqual(
            tokens[0],
            Token(TokenType.STRING, 'hello "world" \\ \n\t\'', 0),
        )
        second_pos = len(first_part) + 1
        self.assertEqual(
            tokens[1],
            Token(TokenType.STRING, 'it\'s "ok" \\ \n\t', second_pos),
        )
        self.assertEqual(tokens[2], Token(TokenType.EOF, "", len(source)))

    def test_empty_strings(self) -> None:
        source = '"" \'\''
        tokens = tokenize(source)

        self.assertEqual(
            tokens,
            [
                Token(TokenType.STRING, "", 0),
                Token(TokenType.STRING, "", 3),
                Token(TokenType.EOF, "", len(source)),
            ],
        )

    def test_numbers_positive_negative_int_and_float(self) -> None:
        source = "0 42 -7 3.14 -0.5 100.00"
        tokens = tokenize(source)

        expected = [
            Token(TokenType.NUMBER, "0", 0),
            Token(TokenType.NUMBER, "42", 2),
            Token(TokenType.NUMBER, "-7", 5),
            Token(TokenType.NUMBER, "3.14", 8),
            Token(TokenType.NUMBER, "-0.5", 13),
            Token(TokenType.NUMBER, "100.00", 18),
            Token(TokenType.EOF, "", len(source)),
        ]
        self.assertEqual(tokens, expected)

    def test_lex_error_unterminated_string(self) -> None:
        with self.assertRaises(LexError) as ctx:
            tokenize('a == "hello')
        self.assertEqual(ctx.exception.position, 5)

        with self.assertRaises(LexError) as ctx_single:
            tokenize("'unterminated")
        self.assertEqual(ctx_single.exception.position, 0)

    def test_lex_error_unterminated_string_with_trailing_backslash(self) -> None:
        with self.assertRaises(LexError) as ctx:
            tokenize('a == "abc\\')
        self.assertEqual(ctx.exception.position, 5)

    def test_lex_error_invalid_escape_sequence(self) -> None:
        with self.assertRaises(LexError) as ctx:
            tokenize(r'a == "bad\x"')
        self.assertEqual(ctx.exception.position, 9)

        with self.assertRaises(LexError) as ctx_r:
            tokenize(r"'\r'")
        self.assertEqual(ctx_r.exception.position, 1)

    def test_lex_error_lone_equals_and_bang(self) -> None:
        with self.assertRaises(LexError) as ctx_eq:
            tokenize("a = 1")
        self.assertEqual(ctx_eq.exception.position, 2)

        with self.assertRaises(LexError) as ctx_eq_eof:
            tokenize("a =")
        self.assertEqual(ctx_eq_eof.exception.position, 2)

        with self.assertRaises(LexError) as ctx_bang:
            tokenize("a ! 1")
        self.assertEqual(ctx_bang.exception.position, 2)

        with self.assertRaises(LexError) as ctx_bang_eof:
            tokenize("!")
        self.assertEqual(ctx_bang_eof.exception.position, 0)

    def test_lex_error_invalid_minus_and_trailing_dot(self) -> None:
        with self.assertRaises(LexError) as ctx_lone_minus:
            tokenize("a == -")
        self.assertEqual(ctx_lone_minus.exception.position, 5)

        with self.assertRaises(LexError) as ctx_minus_alpha:
            tokenize("a == -x")
        self.assertEqual(ctx_minus_alpha.exception.position, 5)

        with self.assertRaises(LexError) as ctx_minus_space:
            tokenize("a == - 5")
        self.assertEqual(ctx_minus_space.exception.position, 5)

        with self.assertRaises(LexError) as ctx_trailing_dot:
            tokenize("a == 3.")
        self.assertEqual(ctx_trailing_dot.exception.position, 6)

        with self.assertRaises(LexError) as ctx_trailing_dot_space:
            tokenize("3. ")
        self.assertEqual(ctx_trailing_dot_space.exception.position, 1)

    def test_lex_error_unexpected_characters(self) -> None:
        for source, expected_pos in [
            ("a == @", 5),
            ("$x == 1", 0),
            ("a == 1 & b == 2", 7),
            ("a == 1 | b == 2", 7),
            ("a == 1; b == 2", 6),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(LexError) as ctx:
                    tokenize(source)
                self.assertEqual(ctx.exception.position, expected_pos)


class TestParser(unittest.TestCase):
    """Tests for parsing token streams into immutable AST nodes."""

    def test_simple_comparison_and_literal_types(self) -> None:
        int_expr = parse("age == 30")
        self.assertEqual(
            int_expr,
            ComparisonExpr(FieldRef(("age",)), "==", Literal(30)),
        )
        self.assertIs(type(int_expr.value.value), int)  # type: ignore[union-attr]

        float_expr = parse("score >= -1.5")
        self.assertEqual(
            float_expr,
            ComparisonExpr(FieldRef(("score",)), ">=", Literal(-1.5)),
        )
        self.assertIs(type(float_expr.value.value), float)  # type: ignore[union-attr]

        bool_expr = parse("active != FALSE")
        self.assertEqual(
            bool_expr,
            ComparisonExpr(FieldRef(("active",)), "!=", Literal(False)),
        )
        self.assertIs(type(bool_expr.value.value), bool)  # type: ignore[union-attr]

        null_expr = parse("deleted_at == NULL")
        self.assertEqual(
            null_expr,
            ComparisonExpr(FieldRef(("deleted_at",)), "==", Literal(None)),
        )

        str_expr = parse('name == "alice"')
        self.assertEqual(
            str_expr,
            ComparisonExpr(FieldRef(("name",)), "==", Literal("alice")),
        )

    def test_dotted_field_paths(self) -> None:
        expr = parse("user.profile.address.city == 'Tokyo'")

        self.assertEqual(
            expr,
            ComparisonExpr(
                FieldRef(("user", "profile", "address", "city")),
                "==",
                Literal("Tokyo"),
            ),
        )

    def test_operator_normalization(self) -> None:
        expr = parse("not a IN [1, 2] and b CONTAINS 'x' or c == 3")

        expected = BinaryExpr(
            operator="OR",
            left=BinaryExpr(
                operator="AND",
                left=UnaryExpr(
                    operator="NOT",
                    operand=ComparisonExpr(
                        FieldRef(("a",)),
                        "in",
                        ListLiteral((Literal(1), Literal(2))),
                    ),
                ),
                right=ComparisonExpr(FieldRef(("b",)), "contains", Literal("x")),
            ),
            right=ComparisonExpr(FieldRef(("c",)), "==", Literal(3)),
        )
        self.assertEqual(expr, expected)

    def test_in_empty_and_non_empty_lists(self) -> None:
        empty_expr = parse("tag in []")
        self.assertEqual(
            empty_expr,
            ComparisonExpr(FieldRef(("tag",)), "in", ListLiteral(())),
        )

        mixed_expr = parse('v in [1, -2.5, "a", true, null]')
        self.assertEqual(
            mixed_expr,
            ComparisonExpr(
                FieldRef(("v",)),
                "in",
                ListLiteral(
                    (
                        Literal(1),
                        Literal(-2.5),
                        Literal("a"),
                        Literal(True),
                        Literal(None),
                    )
                ),
            ),
        )

    def test_precedence_not_over_and_over_or(self) -> None:
        expr = parse("a == 1 OR NOT b == 2 AND c == 3")

        expected = BinaryExpr(
            operator="OR",
            left=ComparisonExpr(FieldRef(("a",)), "==", Literal(1)),
            right=BinaryExpr(
                operator="AND",
                left=UnaryExpr(
                    operator="NOT",
                    operand=ComparisonExpr(FieldRef(("b",)), "==", Literal(2)),
                ),
                right=ComparisonExpr(FieldRef(("c",)), "==", Literal(3)),
            ),
        )
        self.assertEqual(expr, expected)

    def test_left_associativity_of_and_and_or(self) -> None:
        and_expr = parse("a == 1 AND b == 2 AND c == 3")
        expected_and = BinaryExpr(
            operator="AND",
            left=BinaryExpr(
                operator="AND",
                left=ComparisonExpr(FieldRef(("a",)), "==", Literal(1)),
                right=ComparisonExpr(FieldRef(("b",)), "==", Literal(2)),
            ),
            right=ComparisonExpr(FieldRef(("c",)), "==", Literal(3)),
        )
        self.assertEqual(and_expr, expected_and)

        or_expr = parse("a == 1 OR b == 2 OR c == 3")
        expected_or = BinaryExpr(
            operator="OR",
            left=BinaryExpr(
                operator="OR",
                left=ComparisonExpr(FieldRef(("a",)), "==", Literal(1)),
                right=ComparisonExpr(FieldRef(("b",)), "==", Literal(2)),
            ),
            right=ComparisonExpr(FieldRef(("c",)), "==", Literal(3)),
        )
        self.assertEqual(or_expr, expected_or)

    def test_nested_parentheses_and_chained_not(self) -> None:
        paren_expr = parse("((a == 1 OR b == 2) AND (c == 3))")
        expected_paren = BinaryExpr(
            operator="AND",
            left=BinaryExpr(
                operator="OR",
                left=ComparisonExpr(FieldRef(("a",)), "==", Literal(1)),
                right=ComparisonExpr(FieldRef(("b",)), "==", Literal(2)),
            ),
            right=ComparisonExpr(FieldRef(("c",)), "==", Literal(3)),
        )
        self.assertEqual(paren_expr, expected_paren)

        double_not = parse("NOT NOT a == 1")
        expected_double_not = UnaryExpr(
            operator="NOT",
            operand=UnaryExpr(
                operator="NOT",
                operand=ComparisonExpr(FieldRef(("a",)), "==", Literal(1)),
            ),
        )
        self.assertEqual(double_not, expected_double_not)

        not_paren = parse("NOT (a == 1 OR b == 2)")
        expected_not_paren = UnaryExpr(
            operator="NOT",
            operand=BinaryExpr(
                operator="OR",
                left=ComparisonExpr(FieldRef(("a",)), "==", Literal(1)),
                right=ComparisonExpr(FieldRef(("b",)), "==", Literal(2)),
            ),
        )
        self.assertEqual(not_paren, expected_not_paren)

    def test_ast_nodes_are_immutable(self) -> None:
        field = FieldRef(("a",))
        lit = Literal(1)
        list_lit = ListLiteral((lit,))
        comp = ComparisonExpr(field, "==", lit)
        unary = UnaryExpr("NOT", comp)
        binary = BinaryExpr("AND", comp, unary)

        with self.assertRaises(FrozenInstanceError):
            field.path = ("b",)  # type: ignore[misc]
        with self.assertRaises(FrozenInstanceError):
            lit.value = 2  # type: ignore[misc]
        with self.assertRaises(FrozenInstanceError):
            list_lit.items = ()  # type: ignore[misc]
        with self.assertRaises(FrozenInstanceError):
            comp.operator = "!="  # type: ignore[misc]
        with self.assertRaises(FrozenInstanceError):
            unary.operator = "AND"  # type: ignore[misc]
        with self.assertRaises(FrozenInstanceError):
            binary.operator = "OR"  # type: ignore[misc]

    def test_parse_errors_with_exact_positions(self) -> None:
        cases = [
            ("", 0),
            ("   \t\n", 5),
            ("a ==", 4),
            ("a in", 4),
            ("x == [1]", 5),
            ("x in 1", 5),
            ("x contains [1]", 11),
            ("x < [1]", 4),
            ("x in [1,]", 8),
            ("(a == 1", 7),
            ("a in [1, 2", 10),
            ("a. == 1", 3),
            ("a == 1 b == 2", 7),
            ("a == 1)", 6),
            ("()", 1),
            ("a in [1 2]", 8),
            ("a in [x]", 6),
            ("1 == 1", 0),
            ("a 1", 2),
        ]

        for source, expected_pos in cases:
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as ctx:
                    parse(source)
                self.assertEqual(ctx.exception.position, expected_pos)


class TestEvaluatorFieldResolution(unittest.TestCase):
    """Tests for nested field resolution, MISSING sentinel, and None handling."""

    def test_nested_field_lookup_and_mapping_types(self) -> None:
        record = MappingProxyType(
            {
                "user": MappingProxyType(
                    {
                        "profile": {"name": "Alice", "tier": 2},
                    }
                )
            }
        )

        self.assertTrue(evaluate(parse("user.profile.name == 'Alice'"), record))
        self.assertTrue(evaluate(parse("user.profile.tier == 2"), record))
        self.assertFalse(evaluate(parse("user.profile.missing == 2"), record))

    def test_non_mapping_intermediate_resolves_to_missing(self) -> None:
        for intermediate in [42, "text", [1, 2], None, True]:
            with self.subTest(intermediate=intermediate):
                record = {"a": intermediate}
                self.assertFalse(evaluate(parse("a.b == null"), record))
                self.assertTrue(evaluate(parse("a.b != null"), record))
                self.assertFalse(evaluate(parse("a.b.c == 1"), record))

    def test_missing_versus_explicit_none(self) -> None:
        present_none = {"x": None}
        missing: dict[str, object] = {}

        self.assertTrue(evaluate(parse("x == null"), present_none))
        self.assertFalse(evaluate(parse("x != null"), present_none))

        self.assertFalse(evaluate(parse("x == null"), missing))
        self.assertTrue(evaluate(parse("x != null"), missing))
        self.assertFalse(evaluate(parse("x == 0"), missing))
        self.assertTrue(evaluate(parse("x != 0"), missing))
        self.assertFalse(evaluate(parse("x == false"), missing))
        self.assertTrue(evaluate(parse("x != false"), missing))
        self.assertFalse(evaluate(parse("x == ''"), missing))
        self.assertTrue(evaluate(parse("x != ''"), missing))


class TestEvaluatorEquality(unittest.TestCase):
    """Tests for strict equality and inequality semantics."""

    def test_strict_bool_versus_numeric_equality(self) -> None:
        self.assertFalse(evaluate(parse("v == 1"), {"v": True}))
        self.assertTrue(evaluate(parse("v != 1"), {"v": True}))
        self.assertFalse(evaluate(parse("v == 0"), {"v": False}))
        self.assertTrue(evaluate(parse("v != 0"), {"v": False}))
        self.assertFalse(evaluate(parse("v == 1.0"), {"v": True}))
        self.assertTrue(evaluate(parse("v != 1.0"), {"v": True}))
        self.assertFalse(evaluate(parse("v == 0.0"), {"v": False}))
        self.assertTrue(evaluate(parse("v != 0.0"), {"v": False}))

        self.assertFalse(evaluate(parse("v == true"), {"v": 1}))
        self.assertTrue(evaluate(parse("v != true"), {"v": 1}))
        self.assertFalse(evaluate(parse("v == false"), {"v": 0}))
        self.assertTrue(evaluate(parse("v != false"), {"v": 0}))
        self.assertFalse(evaluate(parse("v == true"), {"v": 1.0}))
        self.assertFalse(evaluate(parse("v == false"), {"v": 0.0}))

    def test_int_float_and_bool_equality(self) -> None:
        self.assertTrue(evaluate(parse("v == 1.0"), {"v": 1}))
        self.assertFalse(evaluate(parse("v != 1.0"), {"v": 1}))
        self.assertTrue(evaluate(parse("v == 1"), {"v": 1.0}))
        self.assertTrue(evaluate(parse("v == 0.0"), {"v": 0}))
        self.assertTrue(evaluate(parse("v == -5.0"), {"v": -5}))

        self.assertTrue(evaluate(parse("v == true"), {"v": True}))
        self.assertTrue(evaluate(parse("v == false"), {"v": False}))
        self.assertFalse(evaluate(parse("v == false"), {"v": True}))
        self.assertTrue(evaluate(parse("v != false"), {"v": True}))

    def test_string_and_cross_type_equality(self) -> None:
        self.assertTrue(evaluate(parse("s == 'hello'"), {"s": "hello"}))
        self.assertFalse(evaluate(parse("s == 'HELLO'"), {"s": "hello"}))
        self.assertFalse(evaluate(parse("v == '1'"), {"v": 1}))
        self.assertFalse(evaluate(parse("v == false"), {"v": None}))
        self.assertFalse(evaluate(parse("v == 0"), {"v": None}))
        self.assertFalse(evaluate(parse("v == ''"), {"v": None}))


class TestEvaluatorOrdering(unittest.TestCase):
    """Tests for ordering operators (<, <=, >, >=) and type validation."""

    def test_numeric_ordering(self) -> None:
        record = {"n": 10, "f": 10.5, "neg": -3}

        self.assertTrue(evaluate(parse("n < 11"), record))
        self.assertFalse(evaluate(parse("n < 10"), record))
        self.assertTrue(evaluate(parse("n <= 10"), record))
        self.assertTrue(evaluate(parse("n <= 10.0"), record))
        self.assertTrue(evaluate(parse("n > 9.9"), record))
        self.assertFalse(evaluate(parse("n > 10"), record))
        self.assertTrue(evaluate(parse("n >= 10"), record))
        self.assertTrue(evaluate(parse("f > 10"), record))
        self.assertTrue(evaluate(parse("neg < -2.5"), record))
        self.assertTrue(evaluate(parse("neg >= -3.0"), record))

    def test_string_ordering(self) -> None:
        record = {"name": "banana"}

        self.assertTrue(evaluate(parse("name < 'cherry'"), record))
        self.assertFalse(evaluate(parse("name < 'banana'"), record))
        self.assertTrue(evaluate(parse("name <= 'banana'"), record))
        self.assertTrue(evaluate(parse("name > 'apple'"), record))
        self.assertFalse(evaluate(parse("name > 'banana'"), record))
        self.assertTrue(evaluate(parse("name >= 'banana'"), record))

    def test_missing_field_in_ordering_returns_false(self) -> None:
        empty: dict[str, object] = {}

        for op in ("<", "<=", ">", ">="):
            with self.subTest(op=op):
                self.assertFalse(evaluate(parse(f"x {op} 10"), empty))
                self.assertFalse(evaluate(parse(f"x {op} 'a'"), empty))

    def test_invalid_ordering_types_raise_eval_error(self) -> None:
        cases = [
            ("v < 2", {"v": True}),
            ("v <= 1", {"v": False}),
            ("v > false", {"v": True}),
            ("v < true", {"v": 0}),
            ("v >= false", {"v": 1.0}),
            ("v < 1", {"v": None}),
            ("v <= null", {"v": None}),
            ("v > null", {"v": 1}),
            ("v < null", {"v": "a"}),
            ("v < 20", {"v": "10"}),
            ("v <= '20'", {"v": 10}),
            ("v > 1.5", {"v": "2.0"}),
            ("v < 3", {"v": [1, 2]}),
            ("v >= 1", {"v": {"a": 1}}),
        ]

        for query, record in cases:
            with self.subTest(query=query, record=record):
                with self.assertRaises(EvalError):
                    evaluate(parse(query), record)


class TestEvaluatorMembershipAndContainment(unittest.TestCase):
    """Tests for 'in' and 'contains' operators."""

    def test_in_basic_and_empty_list(self) -> None:
        self.assertTrue(evaluate(parse("status in ['open', 'pending']"), {"status": "open"}))
        self.assertFalse(evaluate(parse("status in ['open', 'pending']"), {"status": "closed"}))
        self.assertFalse(evaluate(parse("status in []"), {"status": "open"}))
        self.assertFalse(evaluate(parse("status in []"), {}))

    def test_in_missing_versus_none(self) -> None:
        self.assertFalse(evaluate(parse("x in [null, 1]"), {}))
        self.assertTrue(evaluate(parse("x in [null, 1]"), {"x": None}))

    def test_in_strict_equality(self) -> None:
        self.assertFalse(evaluate(parse("v in [1, 1.0]"), {"v": True}))
        self.assertFalse(evaluate(parse("v in [0, 0.0]"), {"v": False}))
        self.assertFalse(evaluate(parse("v in [true]"), {"v": 1}))
        self.assertFalse(evaluate(parse("v in [false]"), {"v": 0}))
        self.assertTrue(evaluate(parse("v in [1.0]"), {"v": 1}))
        self.assertTrue(evaluate(parse("v in [1]"), {"v": 1.0}))
        self.assertTrue(evaluate(parse("v in [true]"), {"v": True}))

    def test_contains_on_strings(self) -> None:
        record = {"title": "Hello, World!"}

        self.assertTrue(evaluate(parse("title contains 'World'"), record))
        self.assertTrue(evaluate(parse("title contains ''"), record))
        self.assertFalse(evaluate(parse("title contains 'world'"), record))
        self.assertFalse(evaluate(parse("title contains 'xyz'"), record))

        for bad_query in (
            "title contains 1",
            "title contains 1.5",
            "title contains true",
            "title contains null",
        ):
            with self.subTest(query=bad_query):
                with self.assertRaises(EvalError):
                    evaluate(parse(bad_query), record)

    def test_contains_on_lists_and_tuples_with_strict_equality(self) -> None:
        self.assertTrue(evaluate(parse("tags contains 'py'"), {"tags": ["py", "dsl"]}))
        self.assertFalse(evaluate(parse("tags contains 'go'"), {"tags": ["py", "dsl"]}))
        self.assertTrue(evaluate(parse("tags contains 'py'"), {"tags": ("py", "dsl")}))
        self.assertFalse(evaluate(parse("tags contains 'py'"), {"tags": []}))
        self.assertFalse(evaluate(parse("tags contains 'py'"), {"tags": ()}))

        self.assertFalse(evaluate(parse("nums contains true"), {"nums": [1]}))
        self.assertFalse(evaluate(parse("nums contains 1"), {"nums": [True]}))
        self.assertFalse(evaluate(parse("nums contains false"), {"nums": [0]}))
        self.assertFalse(evaluate(parse("nums contains 0"), {"nums": [False]}))
        self.assertTrue(evaluate(parse("nums contains 1.0"), {"nums": [1]}))
        self.assertTrue(evaluate(parse("nums contains 1"), {"nums": (1.0,)}))
        self.assertTrue(evaluate(parse("nums contains true"), {"nums": (True,)}))
        self.assertTrue(evaluate(parse("nums contains null"), {"nums": [None, 2]}))

    def test_contains_on_missing_and_invalid_field_types(self) -> None:
        self.assertFalse(evaluate(parse("tags contains 'a'"), {}))

        for invalid_value in [42, 3.14, True, None, {"a": 1}]:
            with self.subTest(value=invalid_value):
                with self.assertRaises(EvalError):
                    evaluate(parse("field contains 'a'"), {"field": invalid_value})


class TestEvaluatorBooleanLogic(unittest.TestCase):
    """Tests for NOT, AND, OR, and short-circuit evaluation."""

    def test_not_and_or_truth_tables(self) -> None:
        self.assertFalse(evaluate(parse("NOT a == 1"), {"a": 1}))
        self.assertTrue(evaluate(parse("NOT a == 1"), {"a": 2}))
        self.assertTrue(evaluate(parse("NOT NOT a == 1"), {"a": 1}))

        self.assertTrue(evaluate(parse("a == 1 AND b == 2"), {"a": 1, "b": 2}))
        self.assertFalse(evaluate(parse("a == 1 AND b == 2"), {"a": 1, "b": 0}))
        self.assertFalse(evaluate(parse("a == 1 AND b == 2"), {"a": 0, "b": 2}))
        self.assertFalse(evaluate(parse("a == 1 AND b == 2"), {"a": 0, "b": 0}))

        self.assertTrue(evaluate(parse("a == 1 OR b == 2"), {"a": 1, "b": 2}))
        self.assertTrue(evaluate(parse("a == 1 OR b == 2"), {"a": 1, "b": 0}))
        self.assertTrue(evaluate(parse("a == 1 OR b == 2"), {"a": 0, "b": 2}))
        self.assertFalse(evaluate(parse("a == 1 OR b == 2"), {"a": 0, "b": 0}))

    def test_and_short_circuits_before_rhs_eval_error(self) -> None:
        expr = parse("a == 1 AND b < 5")

        self.assertFalse(evaluate(expr, {"a": 0, "b": "not-a-number"}))
        with self.assertRaises(EvalError):
            evaluate(expr, {"a": 1, "b": "not-a-number"})

    def test_or_short_circuits_before_rhs_eval_error(self) -> None:
        expr = parse("a == 1 OR b contains 'x'")

        self.assertTrue(evaluate(expr, {"a": 1, "b": 123}))
        with self.assertRaises(EvalError):
            evaluate(expr, {"a": 0, "b": 123})


class TestCompiledFilter(unittest.TestCase):
    """Tests for compile_filter, CompiledFilter.matches, and filter_records."""

    def test_compile_filter_attributes_and_immutability(self) -> None:
        source = "age >= 18 AND active == true"
        compiled = compile_filter(source)

        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, source)
        self.assertEqual(compiled.ast, parse(source))

        with self.assertRaises(FrozenInstanceError):
            compiled.source = "other"  # type: ignore[misc]

    def test_compile_filter_propagates_lex_and_parse_errors(self) -> None:
        with self.assertRaises(LexError):
            compile_filter("a = 1")

        with self.assertRaises(ParseError):
            compile_filter("a ==")

    def test_matches_and_filter_records_preserve_order_and_accept_iterators(self) -> None:
        compiled = compile_filter(
            "(user.role in ['admin', 'editor'] AND NOT user.suspended == true) "
            "OR (score >= 90.5 AND tags contains 'vip')"
        )
        records = [
            {
                "id": 1,
                "user": {"role": "admin", "suspended": False},
                "score": 10,
                "tags": [],
            },
            {
                "id": 2,
                "user": {"role": "admin", "suspended": True},
                "score": 50,
                "tags": ["vip"],
            },
            {
                "id": 3,
                "user": {"role": "viewer", "suspended": False},
                "score": 95,
                "tags": ("beta", "vip"),
            },
            {
                "id": 4,
                "user": {"role": "editor"},
                "score": 0,
                "tags": [],
            },
        ]

        self.assertTrue(compiled.matches(records[0]))
        self.assertFalse(compiled.matches(records[1]))
        self.assertTrue(compiled.matches(records[2]))
        self.assertTrue(compiled.matches(records[3]))

        result_from_gen = compiled.filter_records(rec for rec in records)
        self.assertIsInstance(result_from_gen, list)
        self.assertEqual([r["id"] for r in result_from_gen], [1, 3, 4])

        self.assertEqual(compiled.filter_records([]), [])
        self.assertEqual(compiled.filter_records([records[1]]), [])


if __name__ == "__main__":
    unittest.main()
