import unittest
from dataclasses import FrozenInstanceError
from types import MappingProxyType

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


class LexerTests(unittest.TestCase):
    def test_token_types_values_and_positions(self) -> None:
        parts = [
            ("_Field2", TokenType.IDENT, "_Field2"),
            (".", TokenType.DOT, "."),
            ("'text'", TokenType.STRING, "text"),
            ("-0.5", TokenType.NUMBER, "-0.5"),
            ("TrUE", TokenType.BOOL, "true"),
            ("False", TokenType.BOOL, "false"),
            ("NuLl", TokenType.NULL, "null"),
            ("(", TokenType.LPAREN, "("),
            (")", TokenType.RPAREN, ")"),
            ("[", TokenType.LBRACKET, "["),
            ("]", TokenType.RBRACKET, "]"),
            (",", TokenType.COMMA, ","),
            ("==", TokenType.EQ, "=="),
            ("!=", TokenType.NEQ, "!="),
            ("<", TokenType.LT, "<"),
            ("<=", TokenType.LTE, "<="),
            (">", TokenType.GT, ">"),
            (">=", TokenType.GTE, ">="),
            ("aNd", TokenType.AND, "aNd"),
            ("oR", TokenType.OR, "oR"),
            ("nOt", TokenType.NOT, "nOt"),
            ("iN", TokenType.IN, "iN"),
            ("CoNtAiNs", TokenType.CONTAINS, "CoNtAiNs"),
        ]
        source = "\t"
        expected = []
        for spelling, kind, value in parts:
            expected.append(Token(kind, value, len(source)))
            source += spelling + " \r\n"

        expected.append(Token(TokenType.EOF, "", len(source)))
        self.assertEqual(tokenize(source), expected)
        self.assertEqual({token.type for token in expected}, set(TokenType))

    def test_strings_unescape_both_quotes_and_count_characters(self) -> None:
        escapes = r"""\\\"\'\n\t"""
        value = "\\\"'\n\t"
        for quote in ("'", '"'):
            with self.subTest(quote=quote):
                source = f"{quote}é{escapes}{quote}==''"
                end = len(escapes) + 3
                self.assertEqual(tokenize(source), [
                    Token(TokenType.STRING, "é" + value, 0),
                    Token(TokenType.EQ, "==", end),
                    Token(TokenType.STRING, "", end + 2),
                    Token(TokenType.EOF, "", end + 4),
                ])

    def test_numbers_and_keyword_prefixes(self) -> None:
        numbers = ("0", "42", "-7", "3.14", "-0.5", "01", "-0")
        self.assertEqual(
            [(tok.type, tok.value) for tok in tokenize(" ".join(numbers))[:-1]],
            [(TokenType.NUMBER, number) for number in numbers],
        )
        for name in ("android", "or2", "in_value", "falsehood", "nullify", "NOTHING"):
            with self.subTest(name=name):
                self.assertEqual(tokenize(name)[0], Token(TokenType.IDENT, name, 0))

    def test_empty_source_and_whitespace(self) -> None:
        self.assertEqual(tokenize(""), [Token(TokenType.EOF, "", 0)])
        self.assertEqual(tokenize(" \t\r\n"), [Token(TokenType.EOF, "", 4)])

    def test_lex_errors_report_exact_character_offsets(self) -> None:
        cases = [
            ("x == 'open", 5),
            ('x == "open', 5),
            (r"""x == "é\q" """, 7),
            ('x == "a' + "\\", 7),
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == - 1", 5),
            ("x == 3.", 6),
            ("x == -3.x", 7),
            ("x @ 1", 2),
            ("x == １", 5),
            ("café == 1", 3),
            ("x\v==1", 1),
        ]
        for source, position in cases:
            with self.subTest(source=source):
                with self.assertRaises(LexError) as caught:
                    tokenize(source)
                self.assertEqual(caught.exception.position, position)
                self.assertIsInstance(caught.exception, FilterError)
                self.assertTrue(caught.exception.message)


class ParserTests(unittest.TestCase):
    def setUp(self) -> None:
        self.a = ComparisonExpr(FieldRef(("a",)), "==", Literal(1))
        self.b = ComparisonExpr(FieldRef(("b",)), "==", Literal(2))
        self.c = ComparisonExpr(FieldRef(("c",)), "==", Literal(3))

    def test_precedence_and_normalization(self) -> None:
        self.assertEqual(
            parse("a==1 oR NoT b==2 aNd c==3"),
            BinaryExpr("OR", self.a, BinaryExpr("AND", UnaryExpr("NOT", self.b), self.c)),
        )

    def test_binary_operators_associate_to_the_left(self) -> None:
        for operator in ("AND", "OR"):
            with self.subTest(operator=operator):
                self.assertEqual(
                    parse(f"a==1 {operator} b==2 {operator} c==3"),
                    BinaryExpr(operator, BinaryExpr(operator, self.a, self.b), self.c),
                )

    def test_parentheses_and_chained_not(self) -> None:
        self.assertEqual(
            parse("NOT NOT ((a==1 OR b==2) AND c==3)"),
            UnaryExpr("NOT", UnaryExpr("NOT", BinaryExpr(
                "AND", BinaryExpr("OR", self.a, self.b), self.c,
            ))),
        )

    def test_dotted_path_comparisons_and_literal_types(self) -> None:
        for spelling, operator in (("==", "=="), ("!=", "!="), ("<", "<"),
                                   ("<=", "<="), (">", ">"), (">=", ">="),
                                   ("CoNtAiNs", "contains")):
            with self.subTest(operator=operator):
                self.assertEqual(
                    parse(f"Root._child.Leaf2 {spelling} 'value'"),
                    ComparisonExpr(FieldRef(("Root", "_child", "Leaf2")), operator, Literal("value")),
                )

        for spelling, value in (("12", 12), ("-3", -3), ("1.0", 1.0), ("-0.5", -0.5),
                                ("TRUE", True), ("false", False), ("Null", None)):
            with self.subTest(spelling=spelling):
                expr = parse(f"x == {spelling}")
                self.assertEqual(expr, ComparisonExpr(FieldRef(("x",)), "==", Literal(value)))
                self.assertIs(type(expr.value.value), type(value))

    def test_integer_literal_beyond_python_decimal_conversion_limit(self) -> None:
        expr = parse("x == -1" + "0" * 5000)
        self.assertEqual(expr, ComparisonExpr(FieldRef(("x",)), "==", Literal(-(10 ** 5000))))

    def test_membership_lists(self) -> None:
        field = FieldRef(("x",))
        self.assertEqual(parse("x iN []"), ComparisonExpr(field, "in", ListLiteral(())))
        self.assertEqual(
            parse("x IN [1, -2.5, 'a', false, null]"),
            ComparisonExpr(field, "in", ListLiteral(tuple(
                Literal(value) for value in (1, -2.5, "a", False, None)
            ))),
        )

    def test_parse_errors_report_offending_token_offsets(self) -> None:
        cases = [
            ("", 0),
            (" \t", 2),
            ("x", 1),
            ("x == ", 5),
            ("x == [1]", 5),
            ("x CONTAINS []", 11),
            ("x in 1", 5),
            ("x in [[1]]", 6),
            ("x in [1,]", 8),
            ("x in [1", 7),
            ("x in [1 2]", 8),
            ("(x == 1", 7),
            ("()", 1),
            ("x == 1 y", 7),
            ("x == 1)", 6),
            ("x == y", 5),
            ("x. == 1", 3),
            ("x.null == 1", 2),
            ("x == 1 AND", 10),
        ]
        for source, position in cases:
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as caught:
                    parse(source)
                self.assertEqual(caught.exception.position, position)
                self.assertIsInstance(caught.exception, FilterError)
                self.assertTrue(caught.exception.message)


class EvaluatorTests(unittest.TestCase):
    def test_resolves_each_segment_through_mappings(self) -> None:
        expr = parse("root.child.value == 2")
        self.assertIs(evaluate(expr, MappingProxyType({
            "root": MappingProxyType({"child": {"value": 2}}),
        })), True)
        for record in ({"root.child.value": 2}, {"root": {"child": [2]}},
                       {"root": None}, {"Root": {"child": {"value": 2}}}):
            with self.subTest(record=record):
                self.assertIs(evaluate(expr, record), False)

    def test_missing_and_null_are_distinct(self) -> None:
        for source, missing, present in (
            ("a.b == null", False, True),
            ("a.b != null", True, False),
            ("a.b == 2", False, False),
            ("a.b != 2", True, True),
            ("a.b IN [null]", False, True),
        ):
            with self.subTest(source=source):
                expr = parse(source)
                for record in ({}, {"a": {}}, {"a": None}):
                    self.assertIs(evaluate(expr, record), missing)
                self.assertIs(evaluate(expr, {"a": {"b": None}}), present)

        for source in ("a.b < 1", "a.b <= 1", "a.b > 1", "a.b >= 1", "a.b contains 1"):
            with self.subTest(source=source):
                self.assertIs(evaluate(parse(source), {}), False)

    def test_equality_distinguishes_bool_from_numbers_in_both_directions(self) -> None:
        cases = [
            (True, "1", False), (False, "0", False), (True, "1.0", False),
            (0, "false", False), (1.0, "true", False), (1, "1.0", True),
            (1.0, "1", True), (True, "true", True), (False, "false", True),
            ("1", "1", False), ("1", "'1'", True), ([], "false", False),
        ]
        for left, right, expected in cases:
            with self.subTest(left=left, right=right):
                self.assertIs(evaluate(parse(f"x == {right}"), {"x": left}), expected)
                self.assertIs(evaluate(parse(f"x != {right}"), {"x": left}), not expected)

    def test_ordering_accepts_numeric_pairs_and_string_pairs(self) -> None:
        for source, left, expected in (
            ("x < 2", 1.5, True), ("x <= 2.0", 2, True),
            ("x > -3", -1.5, True), ("x >= 0.0", -1, False),
            ("x < 'beta'", "Alpha", True), ("x <= 'abc'", "abc", True),
            ("x > 'a'", "abc", True), ("x >= 'abc'", "ab", False),
        ):
            with self.subTest(source=source, left=left):
                self.assertIs(evaluate(parse(source), {"x": left}), expected)

    def test_ordering_rejects_invalid_pairs(self) -> None:
        for operator in ("<", "<=", ">", ">="):
            for left, right in ((True, "1"), (1, "false"), (False, "true"),
                                (None, "0"), (1, "null"), ("1", "1"),
                                (1, "'1'"), ([], "1"), ({}, "'a'")):
                with self.subTest(operator=operator, left=left, right=right):
                    with self.assertRaises(EvalError) as caught:
                        evaluate(parse(f"x {operator} {right}"), {"x": left})
                    self.assertIsInstance(caught.exception, FilterError)
                    self.assertTrue(caught.exception.message)

    def test_membership_uses_strict_equality(self) -> None:
        for source, left, expected in (
            ("x in [0, 1, 1.0]", True, False), ("x in [0]", False, False),
            ("x in [true, false]", 1, False), ("x in [1.0, null]", 1, True),
            ("x in [1, true]", True, True), ("x in [1, 'a']", "a", True),
            ("x in []", None, False), ("x in [null, 1]", None, True),
        ):
            with self.subTest(source=source, left=left):
                self.assertIs(evaluate(parse(source), {"x": left}), expected)

    def test_containment_handles_substrings_and_strict_sequence_membership(self) -> None:
        for source, left, expected in (
            ("x contains 'bc'", "abc", True), ("x contains 'BC'", "abc", False),
            ("x contains ''", "", True), ("x contains 'ab'", ["abc"], False),
            ("x contains 1", [False, True], False), ("x contains 0", (False,), False),
            ("x contains true", (1, 1.0), False), ("x contains 1.0", [True, 1], True),
            ("x contains false", [0, False], True), ("x contains null", (0, None), True),
            ("x contains null", [], False),
        ):
            with self.subTest(source=source, left=left):
                self.assertIs(evaluate(parse(source), {"x": left}), expected)

    def test_containment_rejects_invalid_field_and_substring_types(self) -> None:
        for left, right in ((1, "1"), (True, "true"), (None, "null"), ({}, "'a'"),
                            ({"a"}, "'a'"), ("abc", "1"), ("abc", "null"), ("abc", "true")):
            with self.subTest(left=left, right=right):
                with self.assertRaises(EvalError):
                    evaluate(parse(f"x contains {right}"), {"x": left})

    def test_boolean_operators_short_circuit_only_when_decided(self) -> None:
        record = {"x": 1, "invalid": None}
        for source, expected in (
            ("x == 2 AND invalid < 2", False),
            ("x == 1 OR invalid < 2", True),
            ("NOT (x == 1 OR invalid < 2)", False),
            ("NOT (x == 2 AND invalid < 2)", True),
            ("NOT NOT x == 1", True),
        ):
            with self.subTest(source=source):
                self.assertIs(evaluate(parse(source), record), expected)

        for source in ("x == 1 AND invalid < 2", "x == 2 OR invalid < 2",
                       "invalid < 2 AND x == 2", "invalid < 2 OR x == 1"):
            with self.subTest(source=source):
                with self.assertRaises(EvalError):
                    evaluate(parse(source), record)


class PublicApiTests(unittest.TestCase):
    def test_package_exports_the_public_api(self) -> None:
        self.assertCountEqual(filter_dsl.__all__, (
            "FilterError", "LexError", "ParseError", "EvalError", "TokenType", "Token",
            "tokenize", "FieldRef", "Literal", "ListLiteral", "ComparisonExpr",
            "UnaryExpr", "BinaryExpr", "Expr", "parse", "evaluate", "CompiledFilter",
            "compile_filter",
        ))
        for name in filter_dsl.__all__:
            with self.subTest(name=name):
                self.assertTrue(hasattr(filter_dsl, name))

    def test_compiled_filter_reuses_ast_and_preserves_record_order_and_identity(self) -> None:
        source = "  enabled == true AND score >= 2.5  "
        compiled = compile_filter(source)
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, source)
        self.assertEqual(compiled.ast, parse(source))

        first = {"enabled": True, "score": 3}
        second = MappingProxyType({"enabled": True, "score": 2.5})
        excluded = {"enabled": False, "score": None}
        self.assertIs(compiled.matches(first), True)
        self.assertIs(compiled.matches(excluded), False)
        records = iter([first, excluded, second, first])
        self.assertEqual([id(record) for record in compiled.filter_records(records)],
                         [id(first), id(second), id(first)])
        self.assertEqual(compiled.filter_records(records), [])

    def test_compiled_filter_propagates_library_errors(self) -> None:
        with self.assertRaises(LexError):
            compile_filter("x = 1")
        with self.assertRaises(ParseError):
            compile_filter("x ==")

        compiled = compile_filter("x < 2")
        with self.assertRaises(EvalError):
            compiled.matches({"x": None})
        with self.assertRaises(EvalError):
            compiled.filter_records([{"x": 1}, {"x": None}])

    def test_tokens_ast_nodes_and_compiled_filters_are_frozen(self) -> None:
        field = FieldRef(("x",))
        literal = Literal(1)
        comparison = ComparisonExpr(field, "in", ListLiteral((literal,)))
        unary = UnaryExpr("NOT", comparison)
        binary = BinaryExpr("AND", comparison, unary)
        for instance, attribute in (
            (Token(TokenType.IDENT, "x", 0), "value"),
            (field, "path"), (literal, "value"), (comparison.value, "items"),
            (comparison, "field"), (unary, "operand"), (binary, "left"),
            (compile_filter("x in [1]"), "ast"),
        ):
            with self.subTest(node=type(instance).__name__):
                with self.assertRaises(FrozenInstanceError):
                    setattr(instance, attribute, None)
