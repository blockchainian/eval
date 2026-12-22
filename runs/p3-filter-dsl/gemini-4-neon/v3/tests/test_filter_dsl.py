from __future__ import annotations

from collections.abc import Iterator, Mapping
from dataclasses import FrozenInstanceError
from typing import Any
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


class _ReadOnlyMapping(Mapping[str, Any]):
    """Minimal Mapping implementation for verifying non-dict Mapping support."""

    def __init__(self, backing: dict[str, Any]) -> None:
        self._backing = backing

    def __getitem__(self, key: str) -> Any:
        return self._backing[key]

    def __iter__(self) -> Iterator[str]:
        return iter(self._backing)

    def __len__(self) -> int:
        return len(self._backing)


class TestPublicExports(unittest.TestCase):
    def test_all_exports_present(self) -> None:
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
            self.assertTrue(hasattr(filter_dsl, name), f"Missing export: {name}")

    def test_error_hierarchy_and_attributes(self) -> None:
        lex_err = LexError("bad char", 4)
        self.assertIsInstance(lex_err, FilterError)
        self.assertEqual(lex_err.message, "bad char")
        self.assertEqual(lex_err.position, 4)

        parse_err = ParseError("bad syntax", 7)
        self.assertIsInstance(parse_err, FilterError)
        self.assertEqual(parse_err.message, "bad syntax")
        self.assertEqual(parse_err.position, 7)

        eval_err = EvalError("type mismatch")
        self.assertIsInstance(eval_err, FilterError)
        self.assertEqual(eval_err.message, "type mismatch")

    def test_ast_and_compiled_filter_are_immutable(self) -> None:
        node = Literal(value=1)
        with self.assertRaises(FrozenInstanceError):
            node.value = 2  # type: ignore[misc]

        compiled = compile_filter("a == 1")
        with self.assertRaises(FrozenInstanceError):
            compiled.source = "b == 2"  # type: ignore[misc]


class TestLexer(unittest.TestCase):
    def test_empty_and_whitespace_only(self) -> None:
        self.assertEqual(tokenize(""), [Token(TokenType.EOF, "", 0)])
        self.assertEqual(tokenize(" \t\r\n "), [Token(TokenType.EOF, "", 5)])

    def test_all_punctuation_and_operators(self) -> None:
        source = "( ) [ ] , . == != < <= > >="
        tokens = tokenize(source)
        expected_types = [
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
            TokenType.EOF,
        ]
        self.assertEqual([t.type for t in tokens], expected_types)
        self.assertEqual(tokens[-1], Token(TokenType.EOF, "", len(source)))

    def test_identifiers_and_case_insensitive_keywords(self) -> None:
        source = "_foo bar_123 AND and Or oR NoT iN CoNtAiNs True FALSE nUlL"
        tokens = tokenize(source)
        expected = [
            (TokenType.IDENT, "_foo"),
            (TokenType.IDENT, "bar_123"),
            (TokenType.AND, "AND"),
            (TokenType.AND, "and"),
            (TokenType.OR, "Or"),
            (TokenType.OR, "oR"),
            (TokenType.NOT, "NoT"),
            (TokenType.IN, "iN"),
            (TokenType.CONTAINS, "CoNtAiNs"),
            (TokenType.BOOL, "true"),
            (TokenType.BOOL, "false"),
            (TokenType.NULL, "null"),
            (TokenType.EOF, ""),
        ]
        self.assertEqual([(t.type, t.value) for t in tokens], expected)

    def test_strings_and_escapes(self) -> None:
        source = r'''"hello\n\t\"world\\" 'single\'quote\\' "" '' '''
        tokens = tokenize(source)
        self.assertEqual(tokens[0], Token(TokenType.STRING, 'hello\n\t"world\\', 0))
        self.assertEqual(tokens[1], Token(TokenType.STRING, "single'quote\\", 21))
        self.assertEqual(tokens[2], Token(TokenType.STRING, "", 39))
        self.assertEqual(tokens[3], Token(TokenType.STRING, "", 42))
        self.assertEqual(tokens[4], Token(TokenType.EOF, "", len(source)))

    def test_numbers(self) -> None:
        source = "0 42 -7 3.14 -0.5"
        tokens = tokenize(source)
        expected = [
            Token(TokenType.NUMBER, "0", 0),
            Token(TokenType.NUMBER, "42", 2),
            Token(TokenType.NUMBER, "-7", 5),
            Token(TokenType.NUMBER, "3.14", 8),
            Token(TokenType.NUMBER, "-0.5", 13),
            Token(TokenType.EOF, "", len(source)),
        ]
        self.assertEqual(tokens, expected)

    def test_lex_errors_with_exact_positions(self) -> None:
        cases = [
            ('a == "unterminated', 5),
            ("a == 'unterminated\\", 5),
            (r'a == "bad\xescape"', 9),
            ("a = 1", 2),
            ("a ! 1", 2),
            ("a == -", 5),
            ("a == -x", 5),
            ("a == 3.", 6),
            ("a == 3. ", 6),
            ("a @ 1", 2),
            ("a == $1", 5),
        ]
        for source, expected_pos in cases:
            with self.subTest(source=source):
                with self.assertRaises(LexError) as ctx:
                    tokenize(source)
                self.assertEqual(ctx.exception.position, expected_pos)


class TestParser(unittest.TestCase):
    def test_simple_comparisons_and_literal_types(self) -> None:
        self.assertEqual(
            parse('name == "alice"'),
            ComparisonExpr(FieldRef(("name",)), "==", Literal("alice")),
        )
        self.assertEqual(
            parse("age >= 21"),
            ComparisonExpr(FieldRef(("age",)), ">=", Literal(21)),
        )
        self.assertEqual(
            parse("score < -3.5"),
            ComparisonExpr(FieldRef(("score",)), "<", Literal(-3.5)),
        )
        self.assertEqual(
            parse("active != FALSE"),
            ComparisonExpr(FieldRef(("active",)), "!=", Literal(False)),
        )
        self.assertEqual(
            parse("deleted == NULL"),
            ComparisonExpr(FieldRef(("deleted",)), "==", Literal(None)),
        )
        self.assertEqual(
            parse('tags CONTAINS "vip"'),
            ComparisonExpr(FieldRef(("tags",)), "contains", Literal("vip")),
        )

    def test_dotted_field_paths(self) -> None:
        expr = parse("user.profile.address.zip == '10001'")
        self.assertEqual(
            expr,
            ComparisonExpr(
                FieldRef(("user", "profile", "address", "zip")),
                "==",
                Literal("10001"),
            ),
        )

    def test_in_operator_empty_and_non_empty_lists(self) -> None:
        empty_expr = parse("role IN []")
        self.assertEqual(
            empty_expr,
            ComparisonExpr(FieldRef(("role",)), "in", ListLiteral(())),
        )

        list_expr = parse('code in [1, 2.5, "x", true, null]')
        self.assertEqual(
            list_expr,
            ComparisonExpr(
                FieldRef(("code",)),
                "in",
                ListLiteral((Literal(1), Literal(2.5), Literal("x"), Literal(True), Literal(None))),
            ),
        )

    def test_precedence_not_gt_and_gt_or(self) -> None:
        expr = parse("a == 1 or not b == 2 and c == 3")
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

    def test_left_associativity_and_or(self) -> None:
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
        expr = parse("NOT NOT ((a == 1 OR b == 2) AND c == 3)")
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
                    right=ComparisonExpr(FieldRef(("c",)), "==", Literal(3)),
                ),
            ),
        )
        self.assertEqual(expr, expected)

    def test_parse_errors_with_exact_positions(self) -> None:
        cases = [
            ("", 0),
            ("   ", 3),
            ("x ==", 4),
            ("x == [1]", 5),
            ("x in 1", 5),
            ("x in [1,]", 8),
            ("x in [1, 2", 10),
            ("(x == 1", 7),
            ("()", 1),
            ("x == 1 y == 2", 7),
            ("x == 1 )", 7),
            ("a..b == 1", 2),
            ("a. == 1", 3),
            ("1 == 1", 0),
            ("x 1", 2),
            ("x == 1 AND", 10),
        ]
        for source, expected_pos in cases:
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as ctx:
                    parse(source)
                self.assertEqual(ctx.exception.position, expected_pos)

    def test_deep_nesting_does_not_hit_recursion_limit(self) -> None:
        depth = 1500
        nested_parens = ("(" * depth) + "x == 1" + (")" * depth)
        expr = parse(nested_parens)
        self.assertTrue(evaluate(expr, {"x": 1}))
        self.assertFalse(evaluate(expr, {"x": 2}))

        chained_not = ("NOT " * depth) + "x == 1"
        not_expr = parse(chained_not)
        self.assertTrue(evaluate(not_expr, {"x": 1}))

        chained_and = " AND ".join(["x == 1"] * depth)
        and_expr = parse(chained_and)
        self.assertTrue(evaluate(and_expr, {"x": 1}))
        self.assertFalse(evaluate(and_expr, {"x": 0}))


class TestEvaluator(unittest.TestCase):
    def test_nested_field_resolution_and_missing_vs_null(self) -> None:
        record = _ReadOnlyMapping(
            {
                "user": _ReadOnlyMapping({"name": "Alice", "middle": None}),
                "count": 5,
            }
        )

        self.assertTrue(evaluate(parse('user.name == "Alice"'), record))
        self.assertTrue(evaluate(parse("user.middle == null"), record))
        self.assertFalse(evaluate(parse("user.middle != null"), record))

        # Missing fields
        self.assertFalse(evaluate(parse("user.missing == null"), record))
        self.assertTrue(evaluate(parse("user.missing != null"), record))
        self.assertFalse(evaluate(parse('user.missing == "x"'), record))
        self.assertTrue(evaluate(parse('user.missing != "x"'), record))

        # Traversing through a non-mapping resolves to MISSING
        self.assertFalse(evaluate(parse("count.sub == 1"), record))
        self.assertTrue(evaluate(parse("count.sub != 1"), record))
        self.assertFalse(evaluate(parse("user.middle.sub == null"), record))

    def test_strict_equality_bool_vs_numbers(self) -> None:
        record = {"flag_t": True, "flag_f": False, "one": 1, "zero": 0, "one_f": 1.0}

        self.assertTrue(evaluate(parse("flag_t == true"), record))
        self.assertFalse(evaluate(parse("flag_t == 1"), record))
        self.assertTrue(evaluate(parse("flag_t != 1"), record))
        self.assertFalse(evaluate(parse("flag_t == 1.0"), record))
        self.assertFalse(evaluate(parse("flag_f == 0"), record))
        self.assertTrue(evaluate(parse("flag_f != 0"), record))

        self.assertFalse(evaluate(parse("one == true"), record))
        self.assertFalse(evaluate(parse("zero == false"), record))
        self.assertFalse(evaluate(parse("one_f == true"), record))

        # int and float numeric equality is preserved
        self.assertTrue(evaluate(parse("one == 1.0"), record))
        self.assertTrue(evaluate(parse("one_f == 1"), record))
        self.assertFalse(evaluate(parse("one != 1.0"), record))

    def test_ordering_comparisons(self) -> None:
        record = {"n": 10, "f": 10.5, "s": "banana", "flag": True, "empty": None}

        self.assertTrue(evaluate(parse("n < 11"), record))
        self.assertTrue(evaluate(parse("n <= 10.0"), record))
        self.assertTrue(evaluate(parse("f > 10"), record))
        self.assertTrue(evaluate(parse("f >= 10.5"), record))
        self.assertFalse(evaluate(parse("n > 10"), record))

        self.assertTrue(evaluate(parse('s > "apple"'), record))
        self.assertTrue(evaluate(parse('s < "cherry"'), record))
        self.assertTrue(evaluate(parse('s >= "banana"'), record))
        self.assertTrue(evaluate(parse('s <= "banana"'), record))

        # Missing field returns False for ordering
        self.assertFalse(evaluate(parse("missing < 10"), record))
        self.assertFalse(evaluate(parse("missing >= 0"), record))

        # Invalid types raise EvalError
        invalid_queries = [
            'n < "11"',
            "s > 5",
            "flag < 2",
            "flag > false",
            "n < true",
            "empty < 1",
            "n < null",
        ]
        for query in invalid_queries:
            with self.subTest(query=query):
                with self.assertRaises(EvalError):
                    evaluate(parse(query), record)

    def test_in_operator_with_strict_equality(self) -> None:
        record = {"n": 1, "flag": True, "empty": None, "zero": 0}

        self.assertTrue(evaluate(parse("n in [1, 2, 3]"), record))
        self.assertTrue(evaluate(parse("n in [1.0, 2.0]"), record))
        self.assertFalse(evaluate(parse("n in [true]"), record))
        self.assertFalse(evaluate(parse("flag in [1, 1.0]"), record))
        self.assertTrue(evaluate(parse("flag in [false, true]"), record))
        self.assertFalse(evaluate(parse("zero in [false]"), record))
        self.assertTrue(evaluate(parse("empty in [1, null]"), record))
        self.assertFalse(evaluate(parse("n in []"), record))
        self.assertFalse(evaluate(parse("missing in [null, 1]"), record))

    def test_contains_operator(self) -> None:
        record = {
            "text": "hello world",
            "tags": ["alpha", 1, True, None],
            "nums": (0, 2.0),
            "count": 42,
            "flag": False,
            "empty": None,
            "meta": {"a": 1},
        }

        self.assertTrue(evaluate(parse('text contains "world"'), record))
        self.assertFalse(evaluate(parse('text contains "xyz"'), record))

        self.assertTrue(evaluate(parse('tags contains "alpha"'), record))
        self.assertTrue(evaluate(parse("tags contains 1.0"), record))
        self.assertTrue(evaluate(parse("tags contains true"), record))
        self.assertTrue(evaluate(parse("tags contains null"), record))
        self.assertFalse(evaluate(parse("tags contains false"), record))

        # Strict equality in sequence contains: 0 != False, 1 != True
        self.assertTrue(evaluate(parse("nums contains 0"), record))
        self.assertTrue(evaluate(parse("nums contains 2"), record))
        self.assertFalse(evaluate(parse("nums contains false"), record))

        # Missing field returns False
        self.assertFalse(evaluate(parse('missing contains "a"'), record))

        # Invalid types raise EvalError
        for query in [
            "text contains 1",
            "text contains null",
            "count contains 4",
            "flag contains false",
            "empty contains null",
            'meta contains "a"',
        ]:
            with self.subTest(query=query):
                with self.assertRaises(EvalError):
                    evaluate(parse(query), record)

    def test_boolean_operators_and_short_circuiting(self) -> None:
        record = {"flag": True, "text": "abc", "count": 1}

        # RHS would raise EvalError (`text < 10` or `count contains "x"`),
        # but short-circuiting must prevent evaluating it.
        self.assertFalse(evaluate(parse('count == 2 AND text < 10'), record))
        self.assertTrue(evaluate(parse('count == 1 OR count contains "x"'), record))

        # When not short-circuited, RHS EvalError is raised.
        with self.assertRaises(EvalError):
            evaluate(parse("count == 1 AND text < 10"), record)
        with self.assertRaises(EvalError):
            evaluate(parse('count == 2 OR count contains "x"'), record)

        # NOT negates result
        self.assertFalse(evaluate(parse("NOT count == 1"), record))
        self.assertTrue(evaluate(parse("NOT count == 2"), record))


class TestCompiledFilter(unittest.TestCase):
    def test_compile_matches_and_filter_records(self) -> None:
        compiled = compile_filter('role == "admin" AND score >= 80')
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, 'role == "admin" AND score >= 80')

        records = [
            {"id": 1, "role": "admin", "score": 95},
            {"id": 2, "role": "user", "score": 99},
            {"id": 3, "role": "admin", "score": 70},
            {"id": 4, "role": "admin", "score": 80.0},
        ]

        self.assertTrue(compiled.matches(records[0]))
        self.assertFalse(compiled.matches(records[1]))

        # Works with any Iterable (e.g., generator)
        filtered = compiled.filter_records(r for r in records)
        self.assertEqual(filtered, [records[0], records[3]])


if __name__ == "__main__":
    unittest.main()
