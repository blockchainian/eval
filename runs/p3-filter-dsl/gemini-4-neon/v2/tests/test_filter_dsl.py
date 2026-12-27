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


class TestPublicApi(unittest.TestCase):
    def test_public_exports_match_specification(self) -> None:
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
        for symbol_name in expected_exports:
            self.assertTrue(hasattr(filter_dsl, symbol_name), symbol_name)

    def test_error_hierarchy_inherits_from_filter_error(self) -> None:
        lex_error = LexError("bad char", 3)
        parse_error = ParseError("bad syntax", 5)
        eval_error = EvalError("bad comparison")

        self.assertIsInstance(lex_error, FilterError)
        self.assertEqual(lex_error.message, "bad char")
        self.assertEqual(lex_error.position, 3)

        self.assertIsInstance(parse_error, FilterError)
        self.assertEqual(parse_error.message, "bad syntax")
        self.assertEqual(parse_error.position, 5)

        self.assertIsInstance(eval_error, FilterError)
        self.assertEqual(eval_error.message, "bad comparison")

    def test_ast_nodes_are_immutable(self) -> None:
        field_ref = FieldRef(("user", "age"))
        literal_node = Literal(42)
        comparison = ComparisonExpr(field_ref, "==", literal_node)

        with self.assertRaises(FrozenInstanceError):
            field_ref.path = ("other",)  # type: ignore[misc]
        with self.assertRaises(FrozenInstanceError):
            comparison.operator = "!="  # type: ignore[misc]


class TestLexer(unittest.TestCase):
    def test_tokenize_all_token_types(self) -> None:
        filter_source = (
            'user.name == "alice" AND age >= 18 OR score <= -3.5 '
            'AND active != true AND note == null '
            'AND (role IN ["admin", \'mod\'] AND NOT tags CONTAINS "beta" '
            'AND rank < 5 AND level > 1)'
        )

        tokens = tokenize(filter_source)
        token_types = [token.type for token in tokens]

        expected_types = [
            TokenType.IDENT,
            TokenType.DOT,
            TokenType.IDENT,
            TokenType.EQ,
            TokenType.STRING,
            TokenType.AND,
            TokenType.IDENT,
            TokenType.GTE,
            TokenType.NUMBER,
            TokenType.OR,
            TokenType.IDENT,
            TokenType.LTE,
            TokenType.NUMBER,
            TokenType.AND,
            TokenType.IDENT,
            TokenType.NEQ,
            TokenType.BOOL,
            TokenType.AND,
            TokenType.IDENT,
            TokenType.EQ,
            TokenType.NULL,
            TokenType.AND,
            TokenType.LPAREN,
            TokenType.IDENT,
            TokenType.IN,
            TokenType.LBRACKET,
            TokenType.STRING,
            TokenType.COMMA,
            TokenType.STRING,
            TokenType.RBRACKET,
            TokenType.AND,
            TokenType.NOT,
            TokenType.IDENT,
            TokenType.CONTAINS,
            TokenType.STRING,
            TokenType.AND,
            TokenType.IDENT,
            TokenType.LT,
            TokenType.NUMBER,
            TokenType.AND,
            TokenType.IDENT,
            TokenType.GT,
            TokenType.NUMBER,
            TokenType.RPAREN,
            TokenType.EOF,
        ]
        self.assertEqual(token_types, expected_types)
        self.assertEqual(tokens[-1], Token(TokenType.EOF, "", len(filter_source)))

    def test_tokenize_case_insensitive_keywords_and_normalized_literals(self) -> None:
        filter_source = "and AnD or Or not Not in In contains CoNtAiNs TRUE False NuLl"

        tokens = tokenize(filter_source)

        expected_types = [
            TokenType.AND,
            TokenType.AND,
            TokenType.OR,
            TokenType.OR,
            TokenType.NOT,
            TokenType.NOT,
            TokenType.IN,
            TokenType.IN,
            TokenType.CONTAINS,
            TokenType.CONTAINS,
            TokenType.BOOL,
            TokenType.BOOL,
            TokenType.NULL,
            TokenType.EOF,
        ]
        self.assertEqual([token.type for token in tokens], expected_types)
        self.assertEqual(tokens[10].value, "true")
        self.assertEqual(tokens[11].value, "false")
        self.assertEqual(tokens[12].value, "null")

    def test_tokenize_strings_with_single_and_double_quotes_and_escapes(self) -> None:
        filter_source = r'"a\\b\"c\'d\ne\tf" ' + r"'x\\y\'z\"w\n\t'"

        tokens = tokenize(filter_source)

        self.assertEqual(tokens[0], Token(TokenType.STRING, 'a\\b"c\'d\ne\tf', 0))
        self.assertEqual(tokens[1], Token(TokenType.STRING, 'x\\y\'z"w\n\t', 19))
        self.assertEqual(tokens[2], Token(TokenType.EOF, "", len(filter_source)))

    def test_tokenize_numbers_positive_negative_int_and_float(self) -> None:
        filter_source = "0 42 -7 3.14 -0.5"

        tokens = tokenize(filter_source)

        expected_tokens = [
            Token(TokenType.NUMBER, "0", 0),
            Token(TokenType.NUMBER, "42", 2),
            Token(TokenType.NUMBER, "-7", 5),
            Token(TokenType.NUMBER, "3.14", 8),
            Token(TokenType.NUMBER, "-0.5", 13),
            Token(TokenType.EOF, "", len(filter_source)),
        ]
        self.assertEqual(tokens, expected_tokens)

    def test_tokenize_skips_all_whitespace_and_tracks_positions(self) -> None:
        filter_source = " \t\n\r_field_1\t==\n10 "

        tokens = tokenize(filter_source)

        expected_tokens = [
            Token(TokenType.IDENT, "_field_1", 4),
            Token(TokenType.EQ, "==", 13),
            Token(TokenType.NUMBER, "10", 16),
            Token(TokenType.EOF, "", len(filter_source)),
        ]
        self.assertEqual(tokens, expected_tokens)

    def test_tokenize_errors_report_exact_position(self) -> None:
        error_cases = [
            ("unterminated_double_quote", 'x == "abc', 5),
            ("unterminated_single_quote", "x == 'abc", 5),
            ("lone_equals", "x = 1", 2),
            ("lone_bang", "x ! 1", 2),
            ("lone_minus_at_eof", "x == -", 5),
            ("lone_minus_before_ident", "x == -abc", 5),
            ("unexpected_character", "x == @1", 5),
        ]

        for case_name, filter_source, expected_position in error_cases:
            with self.subTest(case=case_name):
                with self.assertRaises(LexError) as raised_ctx:
                    tokenize(filter_source)
                self.assertEqual(raised_ctx.exception.position, expected_position)

    def test_tokenize_bad_escape_raises_lex_error(self) -> None:
        filter_source = r'x == "a\q"'

        with self.assertRaises(LexError) as raised_ctx:
            tokenize(filter_source)

        self.assertIn(raised_ctx.exception.position, (7, 8))

    def test_tokenize_trailing_dot_number_raises_lex_error(self) -> None:
        filter_source = "x == 3."

        with self.assertRaises(LexError) as raised_ctx:
            tokenize(filter_source)

        self.assertIn(raised_ctx.exception.position, (5, 6, 7))


class TestParser(unittest.TestCase):
    def test_parse_operator_precedence_not_over_and_over_or(self) -> None:
        parsed_expr = parse("a == 1 or not b == 2 and c == 3")

        expected_expr = BinaryExpr(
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
        self.assertEqual(parsed_expr, expected_expr)

    def test_parse_left_associativity_for_and_and_or(self) -> None:
        and_expr = parse("a == 1 and b == 2 and c == 3")
        or_expr = parse("a == 1 or b == 2 or c == 3")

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
        self.assertEqual(and_expr, expected_and)
        self.assertEqual(or_expr, expected_or)

    def test_parse_nested_parentheses_override_precedence(self) -> None:
        parsed_expr = parse("((a == 1 or b == 2) and c == 3)")

        expected_expr = BinaryExpr(
            operator="AND",
            left=BinaryExpr(
                operator="OR",
                left=ComparisonExpr(FieldRef(("a",)), "==", Literal(1)),
                right=ComparisonExpr(FieldRef(("b",)), "==", Literal(2)),
            ),
            right=ComparisonExpr(FieldRef(("c",)), "==", Literal(3)),
        )
        self.assertEqual(parsed_expr, expected_expr)

    def test_parse_chained_not_expressions(self) -> None:
        parsed_expr = parse("not NOT a == 1")

        expected_expr = UnaryExpr(
            operator="NOT",
            operand=UnaryExpr(
                operator="NOT",
                operand=ComparisonExpr(FieldRef(("a",)), "==", Literal(1)),
            ),
        )
        self.assertEqual(parsed_expr, expected_expr)

    def test_parse_dotted_field_paths_and_literal_types(self) -> None:
        parsed_expr = parse(
            'user.profile.age >= 21 and user.meta.score < -1.5 '
            'and user.verified == true and user.deleted_at == null '
            'and user.role CONTAINS "dev"'
        )

        self.assertIsInstance(parsed_expr, BinaryExpr)
        # Verify the rightmost comparison has normalized lowercase operator and dotted path.
        assert isinstance(parsed_expr, BinaryExpr)
        self.assertEqual(
            parsed_expr.right,
            ComparisonExpr(FieldRef(("user", "role")), "contains", Literal("dev")),
        )
        # Verify int vs float distinction on literals.
        int_expr = parse("count == 42")
        float_expr = parse("ratio == -0.25")
        assert isinstance(int_expr, ComparisonExpr)
        assert isinstance(float_expr, ComparisonExpr)
        self.assertIs(type(int_expr.value.value), int)  # type: ignore[union-attr]
        self.assertIs(type(float_expr.value.value), float)  # type: ignore[union-attr]

    def test_parse_in_operator_with_empty_and_non_empty_lists(self) -> None:
        empty_list_expr = parse("status IN []")
        populated_list_expr = parse('status In ["open", 1, -2.5, true, null]')

        self.assertEqual(
            empty_list_expr,
            ComparisonExpr(FieldRef(("status",)), "in", ListLiteral(())),
        )
        self.assertEqual(
            populated_list_expr,
            ComparisonExpr(
                FieldRef(("status",)),
                "in",
                ListLiteral(
                    (
                        Literal("open"),
                        Literal(1),
                        Literal(-2.5),
                        Literal(True),
                        Literal(None),
                    )
                ),
            ),
        )

    def test_parse_errors_report_exact_token_position(self) -> None:
        error_cases = [
            ("empty_input", "", 0),
            ("whitespace_only", "   ", 3),
            ("missing_rhs", "x ==", 4),
            ("wrong_rhs_list_for_eq", "x == [1]", 5),
            ("wrong_rhs_scalar_for_in", "x in 1", 5),
            ("trailing_comma_in_list", "x in [1,]", 8),
            ("unclosed_paren", "(x == 1", 7),
            ("unclosed_bracket", "x in [1, 2", 10),
            ("trailing_tokens", "x == 1 y", 7),
            ("trailing_dot_in_field_path", "user. == 1", 6),
        ]

        for case_name, filter_source, expected_position in error_cases:
            with self.subTest(case=case_name):
                with self.assertRaises(ParseError) as raised_ctx:
                    parse(filter_source)
                self.assertEqual(raised_ctx.exception.position, expected_position)


class TestEvaluator(unittest.TestCase):
    def test_nested_field_lookup_and_mapping_support(self) -> None:
        nested_record = MappingProxyType(
            {
                "user": MappingProxyType({"profile": {"city": "Tokyo"}}),
                "scalar": 42,
            }
        )

        self.assertTrue(evaluate(parse('user.profile.city == "Tokyo"'), nested_record))
        self.assertFalse(evaluate(parse('user.profile.zip == "100"'), nested_record))
        self.assertFalse(evaluate(parse("scalar.nested == 42"), nested_record))

    def test_missing_field_versus_explicit_none(self) -> None:
        record = {"present_null": None}

        self.assertTrue(evaluate(parse("present_null == null"), record))
        self.assertFalse(evaluate(parse("present_null != null"), record))
        self.assertFalse(evaluate(parse("missing_field == null"), record))
        self.assertTrue(evaluate(parse("missing_field != null"), record))
        self.assertFalse(evaluate(parse("missing_field == 1"), record))
        self.assertTrue(evaluate(parse("missing_field != 1"), record))

    def test_strict_equality_between_bool_and_numbers(self) -> None:
        record = {"flag_true": True, "flag_false": False, "one_int": 1, "zero_int": 0}

        cases = [
            ("flag_true == 1", False),
            ("flag_true != 1", True),
            ("flag_true == 1.0", False),
            ("flag_false == 0", False),
            ("flag_false != 0", True),
            ("one_int == true", False),
            ("zero_int == false", False),
            ("one_int == 1.0", True),
            ("one_int != 1.0", False),
            ("flag_true == true", True),
            ("flag_false == false", True),
        ]

        for filter_source, expected_result in cases:
            with self.subTest(expr=filter_source):
                self.assertIs(evaluate(parse(filter_source), record), expected_result)

    def test_numeric_and_string_ordering(self) -> None:
        record = {"age": 20, "score": -1.5, "name": "banana"}

        cases = [
            ("age < 25", True),
            ("age <= 20.0", True),
            ("age > 20", False),
            ("age >= 19.5", True),
            ("score < -1", True),
            ('name > "apple"', True),
            ('name <= "banana"', True),
            ('name < "apple"', False),
            ("missing < 10", False),
            ("missing >= 10", False),
        ]

        for filter_source, expected_result in cases:
            with self.subTest(expr=filter_source):
                self.assertIs(evaluate(parse(filter_source), record), expected_result)

    def test_ordering_raises_eval_error_on_invalid_types(self) -> None:
        record = {
            "flag": True,
            "empty": None,
            "count": 5,
            "label": "5",
            "items": [1, 2],
        }

        invalid_expressions = [
            "flag < 2",
            "flag >= false",
            "count < true",
            "empty < 10",
            "count < null",
            "label < 10",
            'count > "3"',
            "items < 2",
        ]

        for filter_source in invalid_expressions:
            with self.subTest(expr=filter_source):
                with self.assertRaises(EvalError):
                    evaluate(parse(filter_source), record)

    def test_in_operator_uses_strict_equality_and_handles_missing(self) -> None:
        record = {"flag": True, "count": 1, "empty": None}

        cases = [
            ("count in [1.0, 2.0]", True),
            ("flag in [1, 2]", False),
            ("count in [true, false]", False),
            ("flag in [true, false]", True),
            ("empty in [null]", True),
            ("missing in [null]", False),
            ("count in []", False),
        ]

        for filter_source, expected_result in cases:
            with self.subTest(expr=filter_source):
                self.assertIs(evaluate(parse(filter_source), record), expected_result)

    def test_contains_on_strings_lists_and_tuples(self) -> None:
        record = {
            "title": "hello world",
            "tags": ["alpha", 1, True, None],
            "coords": (10, False, "north"),
        }

        cases = [
            ('title contains "world"', True),
            ('title contains "mars"', False),
            ("tags contains 1.0", True),
            ("tags contains true", True),
            ("tags contains null", True),
            ("coords contains 0", False),
            ("coords contains false", True),
            ('coords contains "north"', True),
            ('missing contains "a"', False),
        ]

        for filter_source, expected_result in cases:
            with self.subTest(expr=filter_source):
                self.assertIs(evaluate(parse(filter_source), record), expected_result)

    def test_contains_strict_equality_rejects_bool_int_confusion_in_sequences(self) -> None:
        record = {"bools": [True], "ints": [1]}

        self.assertFalse(evaluate(parse("bools contains 1"), record))
        self.assertFalse(evaluate(parse("ints contains true"), record))

    def test_contains_raises_eval_error_on_invalid_types(self) -> None:
        record = {
            "title": "hello",
            "count": 123,
            "flag": True,
            "empty": None,
            "mapping": {"a": 1},
        }

        invalid_expressions = [
            "title contains 1",
            "title contains true",
            "title contains null",
            "count contains 1",
            "flag contains true",
            "empty contains null",
            'mapping contains "a"',
        ]

        for filter_source in invalid_expressions:
            with self.subTest(expr=filter_source):
                with self.assertRaises(EvalError):
                    evaluate(parse(filter_source), record)

    def test_boolean_short_circuiting_skips_rhs_eval_error(self) -> None:
        record = {"ready": False, "bad_num": None}

        # Confirm the RHS expression raises EvalError when evaluated directly.
        with self.assertRaises(EvalError):
            evaluate(parse("bad_num < 5"), record)

        # AND short-circuits when LHS is False.
        self.assertFalse(evaluate(parse("ready == true and bad_num < 5"), record))

        # OR short-circuits when LHS is True.
        self.assertTrue(evaluate(parse("ready == false or bad_num < 5"), record))

        # NOT negates the operand result.
        self.assertTrue(evaluate(parse("not ready == true"), record))


class TestCompiledFilter(unittest.TestCase):
    def test_compile_filter_matches_and_filters_iterable_records(self) -> None:
        filter_source = 'status == "active" and age >= 18'
        compiled_filter = compile_filter(filter_source)

        self.assertIsInstance(compiled_filter, CompiledFilter)
        self.assertEqual(compiled_filter.source, filter_source)
        self.assertEqual(compiled_filter.ast, parse(filter_source))

        sample_records = [
            {"id": 1, "status": "active", "age": 25},
            {"id": 2, "status": "inactive", "age": 30},
            {"id": 3, "status": "active", "age": 16},
            {"id": 4, "status": "active", "age": 18},
        ]

        self.assertTrue(compiled_filter.matches(sample_records[0]))
        self.assertFalse(compiled_filter.matches(sample_records[1]))

        # Pass a generator to verify filter_records accepts arbitrary iterables.
        matched_records = compiled_filter.filter_records(record for record in sample_records)
        self.assertEqual(matched_records, [sample_records[0], sample_records[3]])

    def test_deep_nesting_and_long_chains_do_not_hit_recursion_limit(self) -> None:
        chain_depth = 1500
        long_and_source = " and ".join(["a == 1"] * chain_depth)
        deep_paren_source = "(" * chain_depth + "a == 1" + ")" * chain_depth
        deep_not_source = "not " * chain_depth + "a == 1"

        self.assertTrue(compile_filter(long_and_source).matches({"a": 1}))
        self.assertFalse(compile_filter(long_and_source).matches({"a": 2}))
        self.assertTrue(compile_filter(deep_paren_source).matches({"a": 1}))
        self.assertTrue(compile_filter(deep_not_source).matches({"a": 1}))


if __name__ == "__main__":
    unittest.main()
