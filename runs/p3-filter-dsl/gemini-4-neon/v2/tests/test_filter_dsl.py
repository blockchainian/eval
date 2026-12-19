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


class TestPublicExports(unittest.TestCase):
    def test_all_exports_and_exception_hierarchy(self) -> None:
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

        self.assertTrue(issubclass(LexError, FilterError))
        self.assertTrue(issubclass(ParseError, FilterError))
        self.assertTrue(issubclass(EvalError, FilterError))


class TestLexer(unittest.TestCase):
    def test_all_token_types_and_positions(self) -> None:
        source = (
            'user.age >= -12.5 AND NOT (status != "ok" OR tags CONTAINS \'a\' '
            "OR score < 10 OR score <= 10 OR score > 0 OR flag == true "
            "OR empty == null OR kind IN [1, 2])"
        )
        tokens = tokenize(source)
        token_types = [t.type for t in tokens]

        expected_types = [
            TokenType.IDENT,
            TokenType.DOT,
            TokenType.IDENT,
            TokenType.GTE,
            TokenType.NUMBER,
            TokenType.AND,
            TokenType.NOT,
            TokenType.LPAREN,
            TokenType.IDENT,
            TokenType.NEQ,
            TokenType.STRING,
            TokenType.OR,
            TokenType.IDENT,
            TokenType.CONTAINS,
            TokenType.STRING,
            TokenType.OR,
            TokenType.IDENT,
            TokenType.LT,
            TokenType.NUMBER,
            TokenType.OR,
            TokenType.IDENT,
            TokenType.LTE,
            TokenType.NUMBER,
            TokenType.OR,
            TokenType.IDENT,
            TokenType.GT,
            TokenType.NUMBER,
            TokenType.OR,
            TokenType.IDENT,
            TokenType.EQ,
            TokenType.BOOL,
            TokenType.OR,
            TokenType.IDENT,
            TokenType.EQ,
            TokenType.NULL,
            TokenType.OR,
            TokenType.IDENT,
            TokenType.IN,
            TokenType.LBRACKET,
            TokenType.NUMBER,
            TokenType.COMMA,
            TokenType.NUMBER,
            TokenType.RBRACKET,
            TokenType.RPAREN,
            TokenType.EOF,
        ]
        self.assertEqual(token_types, expected_types)
        self.assertEqual(tokens[-1], Token(TokenType.EOF, "", len(source)))
        self.assertEqual(set(token_types), set(TokenType))

    def test_case_insensitive_keywords_and_identifiers(self) -> None:
        cases = [
            ("and", TokenType.AND, "and"),
            ("AnD", TokenType.AND, "AnD"),
            ("or", TokenType.OR, "or"),
            ("Or", TokenType.OR, "Or"),
            ("not", TokenType.NOT, "not"),
            ("in", TokenType.IN, "in"),
            ("contains", TokenType.CONTAINS, "contains"),
            ("CoNtAiNs", TokenType.CONTAINS, "CoNtAiNs"),
            ("TRUE", TokenType.BOOL, "true"),
            ("False", TokenType.BOOL, "false"),
            ("NULL", TokenType.NULL, "null"),
            ("_a1_B2", TokenType.IDENT, "_a1_B2"),
            ("android", TokenType.IDENT, "android"),
            ("nullable", TokenType.IDENT, "nullable"),
        ]
        for text, expected_type, expected_value in cases:
            with self.subTest(text=text):
                tokens = tokenize(text)
                self.assertEqual(
                    tokens,
                    [
                        Token(expected_type, expected_value, 0),
                        Token(TokenType.EOF, "", len(text)),
                    ],
                )

    def test_strings_and_escapes(self) -> None:
        cases = [
            ('""', ""),
            ("''", ""),
            ('"hello\\nworld\\t!"', "hello\nworld\t!"),
            ("'it\\'s \\\"quoted\\\" \\\\ done'", "it's \"quoted\" \\ done"),
            ('"single \' inside"', "single ' inside"),
            ("'double \" inside'", 'double " inside'),
        ]
        for source, expected in cases:
            with self.subTest(source=source):
                tokens = tokenize(f"  {source}")
                self.assertEqual(tokens[0], Token(TokenType.STRING, expected, 2))
                self.assertEqual(tokens[1], Token(TokenType.EOF, "", len(source) + 2))

    def test_numbers_and_whitespace(self) -> None:
        source = " \t\n\r0  42\t-7\n3.14\r-0.5 "
        tokens = tokenize(source)
        self.assertEqual(
            [(t.type, t.value) for t in tokens[:-1]],
            [
                (TokenType.NUMBER, "0"),
                (TokenType.NUMBER, "42"),
                (TokenType.NUMBER, "-7"),
                (TokenType.NUMBER, "3.14"),
                (TokenType.NUMBER, "-0.5"),
            ],
        )
        self.assertEqual(tokens[-1], Token(TokenType.EOF, "", len(source)))

    def test_lex_errors_with_exact_positions(self) -> None:
        cases = [
            ('x == "unterminated', 5),
            ("x == 'unterminated", 5),
            ('x == "ends_with_slash\\', 5),
            ('x == "bad\\xescape"', 9),
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == -a", 5),
            ("x == 3.", 6),
            ("x == -3. ", 7),
            ("x == @", 5),
            ("café == 1", 3),
        ]
        for source, expected_pos in cases:
            with self.subTest(source=source):
                with self.assertRaises(LexError) as ctx:
                    tokenize(source)
                self.assertEqual(ctx.exception.position, expected_pos)
                self.assertIsInstance(ctx.exception.message, str)
                self.assertTrue(ctx.exception.message)


class TestParser(unittest.TestCase):
    def test_precedence_and_associativity(self) -> None:
        # NOT binds tighter than AND, which binds tighter than OR
        ast = parse("a == 1 OR NOT b == 2 AND c == 3")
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
        self.assertEqual(ast, expected)

        # Left-associativity for AND
        and_ast = parse("a == 1 AND b == 2 AND c == 3")
        self.assertEqual(
            and_ast,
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

        # Left-associativity for OR
        or_ast = parse("a == 1 or b == 2 Or c == 3")
        self.assertEqual(
            or_ast,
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

    def test_parentheses_chained_not_and_dotted_paths(self) -> None:
        ast = parse("NOT NOT ((user.profile.age >= 18 OR a.b == null) AND c != false)")
        expected = UnaryExpr(
            operator="NOT",
            operand=UnaryExpr(
                operator="NOT",
                operand=BinaryExpr(
                    operator="AND",
                    left=BinaryExpr(
                        operator="OR",
                        left=ComparisonExpr(
                            FieldRef(("user", "profile", "age")), ">=", Literal(18)
                        ),
                        right=ComparisonExpr(FieldRef(("a", "b")), "==", Literal(None)),
                    ),
                    right=ComparisonExpr(FieldRef(("c",)), "!=", Literal(False)),
                ),
            ),
        )
        self.assertEqual(ast, expected)

    def test_lists_operator_normalization_and_number_types(self) -> None:
        empty_in = parse("tags IN []")
        self.assertEqual(
            empty_in,
            ComparisonExpr(FieldRef(("tags",)), "in", ListLiteral(())),
        )

        non_empty_in = parse('x In [1, -2.5, "s", true, null]')
        self.assertEqual(
            non_empty_in,
            ComparisonExpr(
                FieldRef(("x",)),
                "in",
                ListLiteral(
                    (
                        Literal(1),
                        Literal(-2.5),
                        Literal("s"),
                        Literal(True),
                        Literal(None),
                    )
                ),
            ),
        )
        assert isinstance(non_empty_in, ComparisonExpr)
        assert isinstance(non_empty_in.value, ListLiteral)
        self.assertIs(type(non_empty_in.value.items[0].value), int)
        self.assertIs(type(non_empty_in.value.items[1].value), float)

        contains_expr = parse('title CONTAINS "py"')
        self.assertEqual(
            contains_expr,
            ComparisonExpr(FieldRef(("title",)), "contains", Literal("py")),
        )

    def test_ast_nodes_are_immutable(self) -> None:
        node = parse("a == 1")
        with self.assertRaises(FrozenInstanceError):
            node.operator = "!="  # type: ignore[misc]

    def test_parse_errors_with_exact_positions(self) -> None:
        cases = [
            ("", 0),
            ("   ", 3),
            ("x ==", 4),
            ("x in", 4),
            ("x == [1]", 5),
            ("x in 1", 5),
            ("x contains [1]", 11),
            ("x in [1,]", 8),
            ("x in [,]", 6),
            ("(x == 1", 7),
            ("x in [1, 2", 10),
            ("x == 1 y == 2", 7),
            ("x == 1 )", 7),
            ("a. == 1", 3),
            ("x 1", 2),
            ("()", 1),
            ("NOT", 3),
        ]
        for source, expected_pos in cases:
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as ctx:
                    parse(source)
                self.assertEqual(ctx.exception.position, expected_pos)
                self.assertIsInstance(ctx.exception.message, str)
                self.assertTrue(ctx.exception.message)


class TestEvaluator(unittest.TestCase):
    def test_nested_field_lookup_and_missing_vs_none(self) -> None:
        record = MappingProxyType(
            {
                "user": MappingProxyType({"name": "Ada", "bio": None}),
                "count": 5,
            }
        )
        cases = [
            ('user.name == "Ada"', True),
            ("user.bio == null", True),
            ("user.bio != null", False),
            ("user.missing == null", False),
            ("user.missing != null", True),
            ('user.missing == "x"', False),
            ('user.missing != "x"', True),
            ("count.nested == 5", False),
            ("count.nested != 5", True),
            ("user.bio.deep == null", False),
            ("user.missing < 10", False),
            ("user.missing <= 10", False),
            ("user.missing > 10", False),
            ("user.missing >= 10", False),
            ("user.missing in [null, 1]", False),
            ('user.missing contains "a"', False),
        ]
        for source, expected in cases:
            with self.subTest(source=source):
                self.assertIs(evaluate(parse(source), record), expected)

    def test_strict_equality_bool_vs_numeric(self) -> None:
        record = {
            "t": True,
            "f": False,
            "one": 1,
            "zero": 0,
            "one_f": 1.0,
            "zero_f": 0.0,
        }
        cases = [
            ("t == 1", False),
            ("t == 1.0", False),
            ("t != 1", True),
            ("f == 0", False),
            ("f == 0.0", False),
            ("f != 0", True),
            ("one == true", False),
            ("zero == false", False),
            ("one_f == true", False),
            ("zero_f == false", False),
            ("t == true", True),
            ("f == false", True),
            ("one == 1.0", True),
            ("one_f == 1", True),
            ("zero == 0.0", True),
            ("one != 1.0", False),
        ]
        for source, expected in cases:
            with self.subTest(source=source):
                self.assertIs(evaluate(parse(source), record), expected)

    def test_ordering_comparisons_and_type_errors(self) -> None:
        record = {
            "n": 10,
            "f": 10.0,
            "s": "banana",
            "b": True,
            "none": None,
            "items": [1, 2],
            "meta": {"a": 1},
        }
        valid_cases = [
            ("n < 11", True),
            ("n < 10.5", True),
            ("n <= 10.0", True),
            ("f >= 10", True),
            ("f > 9", True),
            ("n > 10", False),
            ('s < "cherry"', True),
            ('s <= "banana"', True),
            ('s > "apple"', True),
            ('s >= "banana"', True),
            ('s < "apple"', False),
        ]
        for source, expected in valid_cases:
            with self.subTest(source=source):
                self.assertIs(evaluate(parse(source), record), expected)

        invalid_cases = [
            "b < 2",
            "b >= false",
            "n < true",
            "none < 1",
            "n > null",
            's < 10',
            'n < "10"',
            "items < 5",
            "meta > 0",
        ]
        for source in invalid_cases:
            with self.subTest(source=source):
                with self.assertRaises(EvalError):
                    evaluate(parse(source), record)

    def test_in_operator_with_strict_equality(self) -> None:
        record = {"t": True, "one": 1, "none": None}
        cases = [
            ("t in [1, 1.0]", False),
            ("t in [1, true]", True),
            ("one in [true, false]", False),
            ("one in [true, 1.0]", True),
            ("none in [false, 0]", False),
            ("none in [null]", True),
            ("one in []", False),
        ]
        for source, expected in cases:
            with self.subTest(source=source):
                self.assertIs(evaluate(parse(source), record), expected)

    def test_contains_operator_and_errors(self) -> None:
        record = {
            "text": "hello world",
            "tags": ["py", 1, True, None],
            "nums": (0, 2.0, False),
            "num": 42,
            "flag": True,
            "empty": None,
            "mapping": {"a": 1},
        }
        valid_cases = [
            ('text contains "world"', True),
            ('text contains "xyz"', False),
            ('tags contains "py"', True),
            ("tags contains 1.0", True),
            ("tags contains true", True),
            ("tags contains false", False),
            ("tags contains null", True),
            ("nums contains 2", True),
            ("nums contains 0.0", True),
            ("nums contains true", False),
            ("nums contains false", True),
            ("nums contains 1", False),
        ]
        for source, expected in valid_cases:
            with self.subTest(source=source):
                self.assertIs(evaluate(parse(source), record), expected)

        invalid_cases = [
            "text contains 1",
            "text contains true",
            "text contains null",
            "num contains 4",
            "flag contains true",
            'empty contains "a"',
            'mapping contains "a"',
        ]
        for source in invalid_cases:
            with self.subTest(source=source):
                with self.assertRaises(EvalError):
                    evaluate(parse(source), record)

    def test_boolean_operators_and_short_circuiting(self) -> None:
        record = {"ok": True, "bad": None}

        # RHS would raise EvalError (None < 5), so short-circuiting must skip it
        self.assertIs(evaluate(parse("ok == false AND bad < 5"), record), False)
        self.assertIs(evaluate(parse("ok == true OR bad < 5"), record), True)

        # When not short-circuited, RHS EvalError must be raised
        with self.assertRaises(EvalError):
            evaluate(parse("ok == true AND bad < 5"), record)
        with self.assertRaises(EvalError):
            evaluate(parse("ok == false OR bad < 5"), record)

        # NOT negates operand
        self.assertIs(evaluate(parse("NOT ok == false"), record), True)
        self.assertIs(evaluate(parse("NOT ok == true"), record), False)


class TestCompiledFilter(unittest.TestCase):
    def test_compile_matches_and_filter_records(self) -> None:
        source = 'role in ["admin", "editor"] AND active == true AND age >= 21'
        compiled = compile_filter(source)

        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, source)
        self.assertEqual(compiled.ast, parse(source))

        records = [
            {"id": 1, "role": "admin", "active": True, "age": 30},
            {"id": 2, "role": "viewer", "active": True, "age": 30},
            {"id": 3, "role": "editor", "active": False, "age": 25},
            {"id": 4, "role": "editor", "active": True, "age": 21.0},
            {"id": 5, "role": "admin", "active": 1, "age": 40},
        ]

        self.assertTrue(compiled.matches(records[0]))
        self.assertFalse(compiled.matches(records[4]))

        filtered = compiled.filter_records(r for r in records)
        self.assertEqual([r["id"] for r in filtered], [1, 4])

        with self.assertRaises(FrozenInstanceError):
            compiled.source = "other"  # type: ignore[misc]


if __name__ == "__main__":
    unittest.main()
