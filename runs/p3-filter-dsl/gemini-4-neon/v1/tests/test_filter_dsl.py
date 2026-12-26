from __future__ import annotations

import unittest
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


class TestPublicApi(unittest.TestCase):
    def test_exports_all_specified_public_symbols(self) -> None:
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

        actual_exports = set(filter_dsl.__all__)

        self.assertEqual(actual_exports, expected_exports)

    def test_error_hierarchy_and_attributes(self) -> None:
        lex_error = LexError("unexpected token", 4)
        parse_error = ParseError("expected literal", 9)
        eval_error = EvalError("incompatible types")

        self.assertIsInstance(lex_error, FilterError)
        self.assertIsInstance(parse_error, FilterError)
        self.assertIsInstance(eval_error, FilterError)
        self.assertEqual((lex_error.message, lex_error.position), ("unexpected token", 4))
        self.assertEqual((parse_error.message, parse_error.position), ("expected literal", 9))
        self.assertEqual(eval_error.message, "incompatible types")


class TestLexer(unittest.TestCase):
    def test_tokenizes_operators_punctuation_identifiers_and_eof(self) -> None:
        source = " \tuser_1.age >= 18\r\n(a == b != c < d <= e > f) [x, y]"

        tokens = tokenize(source)

        expected = [
            Token(TokenType.IDENT, "user_1", 2),
            Token(TokenType.DOT, ".", 8),
            Token(TokenType.IDENT, "age", 9),
            Token(TokenType.GTE, ">=", 13),
            Token(TokenType.NUMBER, "18", 16),
            Token(TokenType.LPAREN, "(", 20),
            Token(TokenType.IDENT, "a", 21),
            Token(TokenType.EQ, "==", 23),
            Token(TokenType.IDENT, "b", 26),
            Token(TokenType.NEQ, "!=", 28),
            Token(TokenType.IDENT, "c", 31),
            Token(TokenType.LT, "<", 33),
            Token(TokenType.IDENT, "d", 35),
            Token(TokenType.LTE, "<=", 37),
            Token(TokenType.IDENT, "e", 40),
            Token(TokenType.GT, ">", 42),
            Token(TokenType.IDENT, "f", 44),
            Token(TokenType.RPAREN, ")", 45),
            Token(TokenType.LBRACKET, "[", 47),
            Token(TokenType.IDENT, "x", 48),
            Token(TokenType.COMMA, ",", 49),
            Token(TokenType.IDENT, "y", 51),
            Token(TokenType.RBRACKET, "]", 52),
            Token(TokenType.EOF, "", len(source)),
        ]
        self.assertEqual(tokens, expected)

    def test_tokenizes_case_insensitive_keywords_and_normalized_literals(self) -> None:
        cases = [
            ("and", TokenType.AND, "and"),
            ("AND", TokenType.AND, "AND"),
            ("Or", TokenType.OR, "Or"),
            ("not", TokenType.NOT, "not"),
            ("In", TokenType.IN, "In"),
            ("Contains", TokenType.CONTAINS, "Contains"),
            ("TRUE", TokenType.BOOL, "true"),
            ("False", TokenType.BOOL, "false"),
            ("NULL", TokenType.NULL, "null"),
        ]

        for source, expected_type, expected_text in cases:
            with self.subTest(source=source):
                tokens = tokenize(source)

                self.assertEqual(tokens[0].type, expected_type)
                self.assertEqual(tokens[0].position, 0)
                if expected_type in (TokenType.BOOL, TokenType.NULL):
                    self.assertEqual(tokens[0].value, expected_text)
                self.assertEqual(tokens[-1], Token(TokenType.EOF, "", len(source)))

    def test_tokenizes_quoted_strings_with_escapes(self) -> None:
        cases = [
            ('""', ""),
            ("''", ""),
            (r'"line1\nline2\t\\\""', 'line1\nline2\t\\"'),
            (r"'it\'s\tok\n\\'", "it's\tok\n\\"),
        ]

        for literal_source, expected_text in cases:
            with self.subTest(literal_source=literal_source):
                source = f"  {literal_source}"

                tokens = tokenize(source)

                self.assertEqual(tokens[0], Token(TokenType.STRING, expected_text, 2))
                self.assertEqual(tokens[1], Token(TokenType.EOF, "", len(source)))

    def test_tokenizes_positive_and_negative_numbers(self) -> None:
        cases = ["0", "42", "-7", "3.14", "-0.5"]

        for number_text in cases:
            with self.subTest(number_text=number_text):
                tokens = tokenize(number_text)

                self.assertEqual(
                    tokens,
                    [
                        Token(TokenType.NUMBER, number_text, 0),
                        Token(TokenType.EOF, "", len(number_text)),
                    ],
                )

    def test_rejects_invalid_lexemes_with_exact_position(self) -> None:
        cases = [
            ("unterminated double quote", 'a == "abc', 5),
            ("unterminated single quote", "a == 'abc", 5),
            ("invalid escape sequence", r'"a\q"', 2),
            ("lone equals", "a = 1", 2),
            ("lone bang", "a ! 1", 2),
            ("lone minus at eof", "a == -", 5),
            ("lone minus before ident", "a == -x", 5),
            ("trailing decimal point", "x == 3.", 6),
            ("unexpected ascii char", "a @ b", 2),
            ("unexpected non-ascii char", "a == €", 5),
        ]

        for label, source, expected_position in cases:
            with self.subTest(label=label, source=source):
                with self.assertRaises(LexError) as raised:
                    tokenize(source)

                self.assertEqual(raised.exception.position, expected_position)


class TestParser(unittest.TestCase):
    def test_enforces_precedence_not_over_and_over_or(self) -> None:
        source = "a == 1 or not b == 2 and c == 3"

        ast = parse(source)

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

    def test_parses_and_and_or_left_associatively(self) -> None:
        and_ast = parse("a == 1 and b == 2 and c == 3")
        or_ast = parse("a == 1 or b == 2 or c == 3")

        expected_and = BinaryExpr(
            operator="AND",
            left=BinaryExpr(
                operator="AND",
                left=ComparisonExpr(FieldRef(("a",)), "==", Literal(1)),
                right=ComparisonExpr(FieldRef(("b",)), "==", Literal(2)),
            ),
            right=ComparisonExpr(FieldRef(("c",)), "==", Literal(3)),
        )
        expected_or = BinaryExpr(
            operator="OR",
            left=BinaryExpr(
                operator="OR",
                left=ComparisonExpr(FieldRef(("a",)), "==", Literal(1)),
                right=ComparisonExpr(FieldRef(("b",)), "==", Literal(2)),
            ),
            right=ComparisonExpr(FieldRef(("c",)), "==", Literal(3)),
        )
        self.assertEqual(and_ast, expected_and)
        self.assertEqual(or_ast, expected_or)

    def test_parses_nested_parentheses(self) -> None:
        source = "((a == 1 or b == 2) and c == 3)"

        ast = parse(source)

        expected = BinaryExpr(
            operator="AND",
            left=BinaryExpr(
                operator="OR",
                left=ComparisonExpr(FieldRef(("a",)), "==", Literal(1)),
                right=ComparisonExpr(FieldRef(("b",)), "==", Literal(2)),
            ),
            right=ComparisonExpr(FieldRef(("c",)), "==", Literal(3)),
        )
        self.assertEqual(ast, expected)

    def test_parses_chained_not_expressions(self) -> None:
        source = "not NOT active == true"

        ast = parse(source)

        expected = UnaryExpr(
            operator="NOT",
            operand=UnaryExpr(
                operator="NOT",
                operand=ComparisonExpr(FieldRef(("active",)), "==", Literal(True)),
            ),
        )
        self.assertEqual(ast, expected)

    def test_parses_dotted_paths_and_typed_literals(self) -> None:
        source = "user.profile.age >= 18 and user.score < -0.5 and user.note != null"

        ast = parse(source)

        self.assertIsInstance(ast, BinaryExpr)
        assert isinstance(ast, BinaryExpr)
        left_and = ast.left
        assert isinstance(left_and, BinaryExpr)
        age_cmp = left_and.left
        score_cmp = left_and.right
        note_cmp = ast.right
        assert isinstance(age_cmp, ComparisonExpr)
        assert isinstance(score_cmp, ComparisonExpr)
        assert isinstance(note_cmp, ComparisonExpr)

        self.assertEqual(age_cmp.field, FieldRef(("user", "profile", "age")))
        self.assertEqual(age_cmp.value, Literal(18))
        self.assertIs(type(age_cmp.value.value), int)
        self.assertEqual(score_cmp.value, Literal(-0.5))
        self.assertIs(type(score_cmp.value.value), float)
        self.assertEqual(note_cmp.value, Literal(None))

    def test_parses_in_lists_and_normalizes_keyword_operators(self) -> None:
        source = "tag IN [] or role In ['admin', 'editor'] or title CONTAINS 'lead'"

        ast = parse(source)

        expected = BinaryExpr(
            operator="OR",
            left=BinaryExpr(
                operator="OR",
                left=ComparisonExpr(FieldRef(("tag",)), "in", ListLiteral(())),
                right=ComparisonExpr(
                    FieldRef(("role",)),
                    "in",
                    ListLiteral((Literal("admin"), Literal("editor"))),
                ),
            ),
            right=ComparisonExpr(FieldRef(("title",)), "contains", Literal("lead")),
        )
        self.assertEqual(ast, expected)

    def test_rejects_syntax_errors_with_exact_position(self) -> None:
        cases = [
            ("empty input", "", 0),
            ("whitespace only", "   ", 3),
            ("missing rhs", "x ==", 4),
            ("list rhs for equality", "x == [1]", 5),
            ("scalar rhs for in", "x in 1", 5),
            ("trailing comma in list", "x in [1,]", 8),
            ("unclosed paren", "(x == 1", 7),
            ("unclosed bracket", "x in [1, 2", 10),
            ("trailing tokens", "x == 1 y == 2", 7),
        ]

        for label, source, expected_position in cases:
            with self.subTest(label=label, source=source):
                with self.assertRaises(ParseError) as raised:
                    parse(source)

                self.assertEqual(raised.exception.position, expected_position)

    def test_parses_deep_nesting_without_recursion_error(self) -> None:
        depth = 1500
        deep_not_source = "not " * depth + "a == 1"
        deep_paren_source = "(" * depth + "a == 1" + ")" * depth

        not_ast = parse(deep_not_source)
        paren_ast = parse(deep_paren_source)

        self.assertIsInstance(not_ast, UnaryExpr)
        self.assertEqual(paren_ast, ComparisonExpr(FieldRef(("a",)), "==", Literal(1)))


class TestEvaluator(unittest.TestCase):
    def test_resolves_nested_fields_and_non_mapping_intermediates(self) -> None:
        nested_record: dict[str, Any] = {"user": {"profile": {"name": "ada"}}}
        scalar_intermediate_record: dict[str, Any] = {"user": "ada"}

        self.assertTrue(evaluate(parse("user.profile.name == 'ada'"), nested_record))
        self.assertFalse(evaluate(parse("user.profile.name == 'ada'"), scalar_intermediate_record))
        self.assertTrue(evaluate(parse("user.profile.name != 'ada'"), scalar_intermediate_record))

    def test_distinguishes_missing_field_from_null(self) -> None:
        cases = [
            ("missing equals null", {}, "status == null", False),
            ("missing not-equals null", {}, "status != null", True),
            ("missing equals string", {}, "status == 'ok'", False),
            ("missing not-equals string", {}, "status != 'ok'", True),
            ("null equals null", {"status": None}, "status == null", True),
            ("null not-equals null", {"status": None}, "status != null", False),
            ("null equals string", {"status": None}, "status == 'ok'", False),
            ("null not-equals string", {"status": None}, "status != 'ok'", True),
        ]

        for label, record, source, expected in cases:
            with self.subTest(label=label):
                result = evaluate(parse(source), record)

                self.assertIs(result, expected)

    def test_enforces_strict_equality_for_booleans_and_numbers(self) -> None:
        cases = [
            ({"flag": True}, "flag == 1", False),
            ({"flag": True}, "flag != 1", True),
            ({"flag": True}, "flag == 1.0", False),
            ({"flag": True}, "flag == true", True),
            ({"flag": False}, "flag == 0", False),
            ({"flag": False}, "flag != 0", True),
            ({"flag": False}, "flag == false", True),
            ({"count": 1}, "count == true", False),
            ({"count": 1}, "count == 1.0", True),
            ({"count": 0}, "count == false", False),
            ({"count": 0}, "count == 0.0", True),
        ]

        for record, source, expected in cases:
            with self.subTest(record=record, source=source):
                result = evaluate(parse(source), record)

                self.assertIs(result, expected)

    def test_evaluates_numeric_and_string_ordering(self) -> None:
        cases = [
            ({"score": 10}, "score > 9.5", True),
            ({"score": 10}, "score >= 10.0", True),
            ({"score": 10}, "score < 10", False),
            ({"score": 10}, "score <= 10", True),
            ({"name": "bob"}, "name > 'alice'", True),
            ({"name": "bob"}, "name <= 'bob'", True),
            ({"name": "bob"}, "name < 'alice'", False),
            ({}, "score < 10", False),
            ({}, "score >= 10", False),
        ]

        for record, source, expected in cases:
            with self.subTest(record=record, source=source):
                result = evaluate(parse(source), record)

                self.assertIs(result, expected)

    def test_raises_eval_error_for_invalid_ordering_types(self) -> None:
        cases: list[tuple[str, dict[str, Any], str]] = [
            ("bool vs int", {"field": True}, "field < 2"),
            ("bool vs bool", {"field": False}, "field < true"),
            ("none vs int", {"field": None}, "field < 1"),
            ("int vs null", {"field": 1}, "field < null"),
            ("str vs int", {"field": "10"}, "field > 2"),
            ("list vs int", {"field": [1]}, "field > 0"),
            ("dict vs str", {"field": {"a": 1}}, "field < 'z'"),
        ]

        for label, record, source in cases:
            with self.subTest(label=label, source=source):
                ast = parse(source)

                with self.assertRaises(EvalError):
                    evaluate(ast, record)

    def test_evaluates_in_with_strict_equality_and_missing(self) -> None:
        cases: list[tuple[dict[str, Any], str, bool]] = [
            ({"flag": True}, "flag in [1, 1.0]", False),
            ({"flag": True}, "flag in [1, true]", True),
            ({"count": 1}, "count in [true, false]", False),
            ({"count": 1}, "count in [1.0, 2]", True),
            ({"note": None}, "note in [null]", True),
            ({}, "note in [null]", False),
            ({"count": 1}, "count in []", False),
        ]

        for record, source, expected in cases:
            with self.subTest(record=record, source=source):
                result = evaluate(parse(source), record)

                self.assertIs(result, expected)

    def test_evaluates_contains_on_strings_lists_tuples_and_missing(self) -> None:
        cases: list[tuple[dict[str, Any], str, bool]] = [
            ({"title": "hello world"}, "title contains 'world'", True),
            ({"title": "hello world"}, "title contains 'missing'", False),
            ({"tags": [1, "ops"]}, "tags contains 1.0", True),
            ({"tags": [1, "ops"]}, "tags contains true", False),
            ({"tags": [1, "ops"]}, "tags contains 'ops'", True),
            ({"flags": (True, None)}, "flags contains 1", False),
            ({"flags": (True, None)}, "flags contains true", True),
            ({"flags": (True, None)}, "flags contains null", True),
            ({}, "tags contains 'ops'", False),
        ]

        for record, source, expected in cases:
            with self.subTest(record=record, source=source):
                result = evaluate(parse(source), record)

                self.assertIs(result, expected)

    def test_raises_eval_error_for_invalid_contains_types(self) -> None:
        cases: list[tuple[str, dict[str, Any], str]] = [
            ("string field with number rhs", {"title": "123"}, "title contains 1"),
            ("int field", {"count": 42}, "count contains 4"),
            ("bool field", {"flag": True}, "flag contains true"),
            ("none field", {"note": None}, "note contains null"),
            ("dict field", {"meta": {"a": 1}}, "meta contains 'a'"),
        ]

        for label, record, source in cases:
            with self.subTest(label=label, source=source):
                ast = parse(source)

                with self.assertRaises(EvalError):
                    evaluate(ast, record)

    def test_short_circuits_and_and_or_skipping_rhs_eval_error(self) -> None:
        and_expr = parse("ok == true and bad > 1")
        or_expr = parse("ok == true or bad > 1")

        self.assertFalse(evaluate(and_expr, {"ok": False, "bad": "not-a-number"}))
        self.assertTrue(evaluate(or_expr, {"ok": True, "bad": "not-a-number"}))

        with self.assertRaises(EvalError):
            evaluate(and_expr, {"ok": True, "bad": "not-a-number"})
        with self.assertRaises(EvalError):
            evaluate(or_expr, {"ok": False, "bad": "not-a-number"})

    def test_evaluates_deeply_nested_ast_without_recursion_error(self) -> None:
        even_not_expr = parse("not " * 1500 + "a == 1")
        odd_not_expr = parse("not " * 1501 + "a == 1")
        deep_and_expr = parse(" and ".join(["a == 1"] * 1500))

        self.assertTrue(evaluate(even_not_expr, {"a": 1}))
        self.assertFalse(evaluate(odd_not_expr, {"a": 1}))
        self.assertTrue(evaluate(deep_and_expr, {"a": 1}))


class TestCompiledFilter(unittest.TestCase):
    def test_compile_filter_exposes_source_ast_and_matches(self) -> None:
        source = "user.role == 'admin' and user.active == true"

        compiled = compile_filter(source)

        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, source)
        self.assertEqual(compiled.ast, parse(source))
        self.assertTrue(compiled.matches({"user": {"role": "admin", "active": True}}))
        self.assertFalse(compiled.matches({"user": {"role": "admin", "active": False}}))

    def test_filter_records_consumes_generator_and_preserves_order(self) -> None:
        compiled = compile_filter("priority >= 2 and status != 'archived'")
        records_source = [
            {"id": 1, "priority": 1, "status": "open"},
            {"id": 2, "priority": 3, "status": "open"},
            {"id": 3, "priority": 5, "status": "archived"},
            {"id": 4, "priority": 2, "status": "pending"},
        ]
        record_stream = (record for record in records_source)

        matched = compiled.filter_records(record_stream)

        self.assertEqual(
            matched,
            [
                {"id": 2, "priority": 3, "status": "open"},
                {"id": 4, "priority": 2, "status": "pending"},
            ],
        )


if __name__ == "__main__":
    unittest.main()
