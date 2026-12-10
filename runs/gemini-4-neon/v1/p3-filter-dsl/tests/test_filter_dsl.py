from __future__ import annotations

import dataclasses
import unittest
from types import MappingProxyType
from typing import Any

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


class TestPublicExportsAndErrors(unittest.TestCase):
    def test_public_all_exports(self) -> None:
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
            self.assertTrue(hasattr(filter_dsl, name), f"Missing export {name}")

    def test_error_hierarchy_and_attributes(self) -> None:
        lex_err = LexError("bad char", 4)
        self.assertIsInstance(lex_err, FilterError)
        self.assertEqual(lex_err.message, "bad char")
        self.assertEqual(lex_err.position, 4)

        parse_err = ParseError("bad token", 7)
        self.assertIsInstance(parse_err, FilterError)
        self.assertEqual(parse_err.message, "bad token")
        self.assertEqual(parse_err.position, 7)

        eval_err = EvalError("type mismatch")
        self.assertIsInstance(eval_err, FilterError)
        self.assertEqual(eval_err.message, "type mismatch")


class TestLexer(unittest.TestCase):
    def test_all_token_types(self) -> None:
        source = (
            'foo_1 "hi" 42 true null ( ) [ ] , . '
            "== != < <= > >= AND OR NOT IN CONTAINS"
        )
        tokens = tokenize(source)
        types = [tok.type for tok in tokens]
        self.assertEqual(
            types,
            [
                TokenType.IDENT,
                TokenType.STRING,
                TokenType.NUMBER,
                TokenType.BOOL,
                TokenType.NULL,
                TokenType.LPAREN,
                TokenType.RPAREN,
                TokenType.LBRACKET,
                TokenType.RBRACKET,
                TokenType.COMMA,
                TokenType.DOT,
                TokenType.EQ,
                TokenType.NEQ,
                TokenType.LT,
                TokenType.LTE,
                TokenType.GT,
                TokenType.GTE,
                TokenType.AND,
                TokenType.OR,
                TokenType.NOT,
                TokenType.IN,
                TokenType.CONTAINS,
                TokenType.EOF,
            ],
        )
        self.assertEqual(tokens[-1], Token(TokenType.EOF, "", len(source)))

    def test_whitespace_skipping_and_empty_input(self) -> None:
        self.assertEqual(tokenize(""), [Token(TokenType.EOF, "", 0)])
        self.assertEqual(tokenize(" \t\r\n "), [Token(TokenType.EOF, "", 5)])

    def test_case_insensitive_keywords(self) -> None:
        tokens = tokenize("and Or nOt iN CoNtAiNs TRUE False NuLl")
        self.assertEqual(
            [(t.type, t.value) for t in tokens[:-1]],
            [
                (TokenType.AND, "and"),
                (TokenType.OR, "Or"),
                (TokenType.NOT, "nOt"),
                (TokenType.IN, "iN"),
                (TokenType.CONTAINS, "CoNtAiNs"),
                (TokenType.BOOL, "true"),
                (TokenType.BOOL, "false"),
                (TokenType.NULL, "null"),
            ],
        )

    def test_strings_and_escapes(self) -> None:
        source = r'''"a\\b\"c\'d\ne\tf" 'single\n\'\\"' "" '' '''
        tokens = tokenize(source)
        self.assertEqual(tokens[0], Token(TokenType.STRING, "a\\b\"c'd\ne\tf", 0))
        self.assertEqual(
            tokens[1], Token(TokenType.STRING, "single\n'\\\"", 19)
        )
        self.assertEqual(tokens[2], Token(TokenType.STRING, "", 35))
        self.assertEqual(tokens[3], Token(TokenType.STRING, "", 38))
        self.assertEqual(tokens[4], Token(TokenType.EOF, "", len(source)))

    def test_numbers(self) -> None:
        tokens = tokenize("0 42 -7 3.14 -0.5")
        self.assertEqual(
            [(t.type, t.value, t.position) for t in tokens[:-1]],
            [
                (TokenType.NUMBER, "0", 0),
                (TokenType.NUMBER, "42", 2),
                (TokenType.NUMBER, "-7", 5),
                (TokenType.NUMBER, "3.14", 8),
                (TokenType.NUMBER, "-0.5", 13),
            ],
        )

    def test_lex_errors_with_exact_position(self) -> None:
        cases: list[tuple[str, int]] = [
            ('  "unterminated', 2),
            ("  'unterminated", 2),
            (' "trailing\\', 1),
            (r' "bad \x escape"', 6),
            (r" 'bad \r escape'", 6),
            ("a = 1", 2),
            ("a ! 1", 2),
            ("a == -", 5),
            ("a == -x", 5),
            ("a == 3.", 6),
            ("a == 3.x", 6),
            ("a == @", 5),
            ("foo$bar", 3),
        ]
        for source, expected_pos in cases:
            with self.subTest(source=source):
                with self.assertRaises(LexError) as ctx:
                    tokenize(source)
                self.assertEqual(ctx.exception.position, expected_pos)


class TestParser(unittest.TestCase):
    def test_ast_immutability(self) -> None:
        node = parse("x == 1")
        with self.assertRaises(dataclasses.FrozenInstanceError):
            node.operator = "!="  # type: ignore[misc]

    def test_precedence_not_and_or(self) -> None:
        expr = parse("a == 1 OR b == 2 AND NOT c == 3")
        expected = BinaryExpr(
            operator="OR",
            left=ComparisonExpr(FieldRef(("a",)), "==", Literal(1)),
            right=BinaryExpr(
                operator="AND",
                left=ComparisonExpr(FieldRef(("b",)), "==", Literal(2)),
                right=UnaryExpr(
                    operator="NOT",
                    operand=ComparisonExpr(FieldRef(("c",)), "==", Literal(3)),
                ),
            ),
        )
        self.assertEqual(expr, expected)

    def test_left_associativity_and_or(self) -> None:
        and_expr = parse("a == 1 AND b == 2 AND c == 3")
        self.assertEqual(
            and_expr,
            BinaryExpr(
                operator="AND",
                left=BinaryExpr(
                    operator="AND",
                    left=ComparisonExpr(FieldRef(("a",)), "==", Literal(1)),
                    right=ComparisonExpr(FieldRef(("b",)), "==", Literal(2)),
                ),
                right=ComparisonExpr(FieldRef(("c",)), "==", Literal(3)),
            ),
        )

        or_expr = parse("a == 1 OR b == 2 OR c == 3")
        self.assertEqual(
            or_expr,
            BinaryExpr(
                operator="OR",
                left=BinaryExpr(
                    operator="OR",
                    left=ComparisonExpr(FieldRef(("a",)), "==", Literal(1)),
                    right=ComparisonExpr(FieldRef(("b",)), "==", Literal(2)),
                ),
                right=ComparisonExpr(FieldRef(("c",)), "==", Literal(3)),
            ),
        )

    def test_nested_parentheses_and_chained_not(self) -> None:
        expr = parse("NOT NOT ((a == 1 OR b == 2) AND c != 3)")
        expected = UnaryExpr(
            operator="NOT",
            operand=UnaryExpr(
                operator="NOT",
                operand=BinaryExpr(
                    operator="AND",
                    left=BinaryExpr(
                        operator="OR",
                        left=ComparisonExpr(FieldRef(("a",)), "==", Literal(1)),
                        right=ComparisonExpr(FieldRef(("b",)), "==", Literal(2)),
                    ),
                    right=ComparisonExpr(FieldRef(("c",)), "!=", Literal(3)),
                ),
            ),
        )
        self.assertEqual(expr, expected)

    def test_dotted_field_paths_and_operator_normalization(self) -> None:
        expr = parse("user.profile.tags CONTAINS 'vip' and user.role IN ['admin', 'mod']")
        expected = BinaryExpr(
            operator="AND",
            left=ComparisonExpr(
                FieldRef(("user", "profile", "tags")),
                "contains",
                Literal("vip"),
            ),
            right=ComparisonExpr(
                FieldRef(("user", "role")),
                "in",
                ListLiteral((Literal("admin"), Literal("mod"))),
            ),
        )
        self.assertEqual(expr, expected)

    def test_empty_list_and_number_types(self) -> None:
        empty_in = parse("x in []")
        self.assertEqual(
            empty_in,
            ComparisonExpr(FieldRef(("x",)), "in", ListLiteral(())),
        )

        int_expr = parse("x == -42")
        assert isinstance(int_expr, ComparisonExpr)
        assert isinstance(int_expr.value, Literal)
        self.assertIs(type(int_expr.value.value), int)
        self.assertEqual(int_expr.value.value, -42)

        float_expr = parse("x == 3.0")
        assert isinstance(float_expr, ComparisonExpr)
        assert isinstance(float_expr.value, Literal)
        self.assertIs(type(float_expr.value.value), float)
        self.assertEqual(float_expr.value.value, 3.0)

    def test_parse_errors_with_exact_position(self) -> None:
        cases: list[tuple[str, int]] = [
            ("", 0),
            ("   ", 3),
            ("x ==", 4),
            ("x == [1]", 5),
            ("x in 1", 5),
            ("x contains [1]", 11),
            ("x in [1,]", 8),
            ("(x == 1", 7),
            ("x in [1, 2", 10),
            ("x == 1 y == 2", 7),
            ("a. == 1", 3),
            ("x 1", 2),
            ("AND == 1", 0),
        ]
        for source, expected_pos in cases:
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as ctx:
                    parse(source)
                self.assertEqual(ctx.exception.position, expected_pos)


class TestEvaluator(unittest.TestCase):
    def test_nested_field_lookup_and_mapping_types(self) -> None:
        record: dict[str, Any] = {
            "user": MappingProxyType({"profile": {"age": 30, "name": "Ada"}}),
            "scalar": 123,
        }
        self.assertTrue(evaluate(parse("user.profile.age == 30"), record))
        self.assertTrue(evaluate(parse("user.profile.name == 'Ada'"), record))
        self.assertFalse(evaluate(parse("user.profile.missing == 1"), record))
        self.assertFalse(evaluate(parse("scalar.nested == 1"), record))

    def test_missing_vs_none(self) -> None:
        missing_rec: dict[str, Any] = {}
        none_rec: dict[str, Any] = {"x": None}

        self.assertFalse(evaluate(parse("x == null"), missing_rec))
        self.assertTrue(evaluate(parse("x != null"), missing_rec))
        self.assertFalse(evaluate(parse("x == 1"), missing_rec))
        self.assertTrue(evaluate(parse("x != 1"), missing_rec))
        self.assertFalse(evaluate(parse("x < 5"), missing_rec))
        self.assertFalse(evaluate(parse("x in [null]"), missing_rec))
        self.assertFalse(evaluate(parse("x contains 'a'"), missing_rec))

        self.assertTrue(evaluate(parse("x == null"), none_rec))
        self.assertFalse(evaluate(parse("x != null"), none_rec))
        self.assertFalse(evaluate(parse("x == 0"), none_rec))
        self.assertTrue(evaluate(parse("x != 0"), none_rec))

    def test_strict_equality_bool_vs_numbers(self) -> None:
        self.assertFalse(evaluate(parse("flag == 1"), {"flag": True}))
        self.assertTrue(evaluate(parse("flag != 1"), {"flag": True}))
        self.assertFalse(evaluate(parse("flag == 1.0"), {"flag": True}))
        self.assertFalse(evaluate(parse("flag == 0"), {"flag": False}))
        self.assertTrue(evaluate(parse("flag != 0"), {"flag": False}))
        self.assertFalse(evaluate(parse("flag == 0.0"), {"flag": False}))

        self.assertFalse(evaluate(parse("n == true"), {"n": 1}))
        self.assertFalse(evaluate(parse("n == false"), {"n": 0}))
        self.assertTrue(evaluate(parse("n == 1.0"), {"n": 1}))
        self.assertTrue(evaluate(parse("n == 1"), {"n": 1.0}))
        self.assertTrue(evaluate(parse("flag == true"), {"flag": True}))
        self.assertTrue(evaluate(parse("flag == false"), {"flag": False}))

    def test_ordering_comparisons(self) -> None:
        rec = {"n": 10, "f": 10.5, "s": "banana"}
        self.assertTrue(evaluate(parse("n < 11"), rec))
        self.assertTrue(evaluate(parse("n <= 10.0"), rec))
        self.assertTrue(evaluate(parse("f > 10"), rec))
        self.assertTrue(evaluate(parse("f >= 10.5"), rec))
        self.assertTrue(evaluate(parse("s > 'apple'"), rec))
        self.assertTrue(evaluate(parse("s <= 'banana'"), rec))
        self.assertFalse(evaluate(parse("s < 'apple'"), rec))

    def test_ordering_eval_errors(self) -> None:
        invalid_cases: list[tuple[str, dict[str, Any]]] = [
            ("x < 2", {"x": True}),
            ("x < true", {"x": True}),
            ("x < true", {"x": 0}),
            ("x > 0", {"x": None}),
            ("x < null", {"x": 1}),
            ("x < 5", {"x": "3"}),
            ("x < '5'", {"x": 3}),
            ("x < 5", {"x": [1]}),
            ("x < 'a'", {"x": {"k": "v"}}),
        ]
        for query, record in invalid_cases:
            with self.subTest(query=query, record=record):
                with self.assertRaises(EvalError):
                    evaluate(parse(query), record)

    def test_in_operator_with_strict_equality(self) -> None:
        self.assertTrue(evaluate(parse("x in [1, 2, 3]"), {"x": 2}))
        self.assertTrue(evaluate(parse("x in [1.0, 2.0]"), {"x": 1}))
        self.assertFalse(evaluate(parse("x in [1, 2]"), {"x": True}))
        self.assertFalse(evaluate(parse("x in [0]"), {"x": False}))
        self.assertFalse(evaluate(parse("x in [true, false]"), {"x": 1}))
        self.assertTrue(evaluate(parse("x in [true, false]"), {"x": True}))
        self.assertTrue(evaluate(parse("x in [null, 'a']"), {"x": None}))
        self.assertFalse(evaluate(parse("x in []"), {"x": 1}))

    def test_contains_operator(self) -> None:
        self.assertTrue(evaluate(parse("msg contains 'err'"), {"msg": "fatal error"}))
        self.assertFalse(evaluate(parse("msg contains 'ok'"), {"msg": "fatal error"}))
        with self.assertRaises(EvalError):
            evaluate(parse("msg contains 1"), {"msg": "123"})

        self.assertTrue(evaluate(parse("tags contains 'py'"), {"tags": ["py", "go"]}))
        self.assertTrue(evaluate(parse("nums contains 1.0"), {"nums": (1, 2)}))
        self.assertFalse(evaluate(parse("nums contains true"), {"nums": [1, 2]}))
        self.assertFalse(evaluate(parse("flags contains 1"), {"flags": (True, False)}))
        self.assertTrue(evaluate(parse("items contains null"), {"items": [1, None]}))

        for bad_val in (42, True, None, {"a": 1}):
            with self.subTest(bad_val=bad_val):
                with self.assertRaises(EvalError):
                    evaluate(parse("x contains 'a'"), {"x": bad_val})

    def test_short_circuit_and_or_and_not(self) -> None:
        record = {"type": "str", "val": "not-a-number"}

        # AND short-circuits: RHS would raise EvalError ("not-a-number" > 5)
        self.assertFalse(evaluate(parse("type == 'int' AND val > 5"), record))
        with self.assertRaises(EvalError):
            evaluate(parse("type == 'str' AND val > 5"), record)

        # OR short-circuits: RHS would raise EvalError
        self.assertTrue(evaluate(parse("type == 'str' OR val > 5"), record))
        with self.assertRaises(EvalError):
            evaluate(parse("type == 'int' OR val > 5"), record)

        # NOT negates
        self.assertTrue(evaluate(parse("NOT type == 'int'"), record))
        self.assertFalse(evaluate(parse("NOT type == 'str'"), record))


class TestCompiledFilter(unittest.TestCase):
    def test_compile_matches_and_filter_records(self) -> None:
        compiled = compile_filter("active == true AND score >= 80")
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, "active == true AND score >= 80")
        self.assertEqual(compiled.ast, parse("active == true AND score >= 80"))

        records = [
            {"id": 1, "active": True, "score": 90},
            {"id": 2, "active": False, "score": 95},
            {"id": 3, "active": True, "score": 79.5},
            {"id": 4, "active": 1, "score": 100},
            {"id": 5, "active": True, "score": 80.0},
        ]
        self.assertTrue(compiled.matches(records[0]))
        self.assertFalse(compiled.matches(records[3]))

        filtered = compiled.filter_records(iter(records))
        self.assertEqual([r["id"] for r in filtered], [1, 5])


if __name__ == "__main__":
    unittest.main()
