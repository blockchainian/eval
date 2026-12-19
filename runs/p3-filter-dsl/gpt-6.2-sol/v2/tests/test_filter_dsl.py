from collections import UserDict, defaultdict
from dataclasses import FrozenInstanceError
import unittest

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
    def test_tokens_and_offsets(self) -> None:
        samples = [
            ("_user2", TokenType.IDENT, "_user2"),
            ("AnD1", TokenType.IDENT, "AnD1"),
            ("(", TokenType.LPAREN, "("),
            (")", TokenType.RPAREN, ")"),
            ("[", TokenType.LBRACKET, "["),
            ("]", TokenType.RBRACKET, "]"),
            (",", TokenType.COMMA, ","),
            (".", TokenType.DOT, "."),
            ("==", TokenType.EQ, "=="),
            ("!=", TokenType.NEQ, "!="),
            ("<", TokenType.LT, "<"),
            ("<=", TokenType.LTE, "<="),
            (">", TokenType.GT, ">"),
            (">=", TokenType.GTE, ">="),
            ("aNd", TokenType.AND, "aNd"),
            ("oR", TokenType.OR, "oR"),
            ("NoT", TokenType.NOT, "NoT"),
            ("iN", TokenType.IN, "iN"),
            ("CoNtAiNs", TokenType.CONTAINS, "CoNtAiNs"),
            ("TrUe", TokenType.BOOL, "true"),
            ("FALSE", TokenType.BOOL, "false"),
            ("NuLL", TokenType.NULL, "null"),
            ("0", TokenType.NUMBER, "0"),
            ("42", TokenType.NUMBER, "42"),
            ("-7", TokenType.NUMBER, "-7"),
            ("3.14", TokenType.NUMBER, "3.14"),
            ("-0.5", TokenType.NUMBER, "-0.5"),
            (r'''"\\\"\'\n\t"''', TokenType.STRING, "\\\"'\n\t"),
            (r"""'\\\"\'\n\t'""", TokenType.STRING, "\\\"'\n\t"),
            ('""', TokenType.STRING, ""),
        ]
        source = " \t\r\n"
        expected = []
        for spelling, kind, value in samples:
            expected.append(Token(kind, value, len(source)))
            source += spelling + " "
        expected.append(Token(TokenType.EOF, "", len(source)))

        self.assertEqual(tokenize(source), expected)
        self.assertEqual(tokenize(""), [Token(TokenType.EOF, "", 0)])
        self.assertEqual({token.type for token in expected}, set(TokenType))

    def test_invalid_input_reports_character_offset(self) -> None:
        cases = [
            ('x == "open', 5),
            ("x == 'ends\\", 5),
            (r"'é\q'", 2),
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == -a", 5),
            ("x == 3.", 6),
            ("x == -3.a", 7),
            ("x @ 1", 2),
            ("abcé", 3),
            ("a١", 1),
            ("x\v", 1),
        ]
        for source, position in cases:
            with self.subTest(source=source):
                with self.assertRaises(LexError) as error:
                    tokenize(source)
                self.assertEqual(error.exception.position, position)
                self.assertIsInstance(error.exception, FilterError)
                self.assertTrue(error.exception.message)


class ParserTests(unittest.TestCase):
    def test_precedence_parentheses_and_chained_not(self) -> None:
        a, b, c = (ComparisonExpr(FieldRef((name,)), "==", Literal(1)) for name in "abc")
        cases = [
            ("NoT a==1 oR b==1 aNd c==1", BinaryExpr("OR", UnaryExpr("NOT", a), BinaryExpr("AND", b, c))),
            ("NOT NOT ((a==1 OR b==1) AND c==1)", UnaryExpr("NOT", UnaryExpr("NOT", BinaryExpr("AND", BinaryExpr("OR", a, b), c)))),
        ]
        for source, expected in cases:
            with self.subTest(source=source):
                self.assertEqual(parse(source), expected)

    def test_binary_operators_associate_to_the_left(self) -> None:
        a, b, c = (ComparisonExpr(FieldRef((name,)), "==", Literal(1)) for name in "abc")
        for operator in ("AND", "OR"):
            with self.subTest(operator=operator):
                self.assertEqual(
                    parse(f"a==1 {operator} b==1 {operator} c==1"),
                    BinaryExpr(operator, BinaryExpr(operator, a, b), c),
                )

    def test_paths_operators_and_literal_values(self) -> None:
        field = FieldRef(("User", "_address", "zip2"))
        expected_items = tuple(Literal(value) for value in ("hi", -7, 0.5, True, False, None))
        for spelling, operator, rhs, expected in [
            ("iN", "in", "[]", ListLiteral(())),
            ("IN", "in", "['hi', -7, 0.5, TRUE, False, NULL]", ListLiteral(expected_items)),
            ("CoNtAiNs", "contains", '"hi"', Literal("hi")),
            *((operator, operator, "2", Literal(2)) for operator in ("==", "!=", "<", "<=", ">", ">=")),
        ]:
            with self.subTest(operator=operator, rhs=rhs):
                result = parse(f"User . _address.zip2 {spelling} {rhs}")
                self.assertIsInstance(result, ComparisonExpr)
                self.assertEqual(result, ComparisonExpr(field, operator, expected))
                if isinstance(result.value, ListLiteral):
                    self.assertEqual(
                        [type(item.value) for item in result.value.items],
                        [type(item.value) for item in expected.items],
                    )
                else:
                    self.assertIs(type(result.value.value), type(expected.value))

    def test_integer_literals_larger_than_python_string_conversion_limit(self) -> None:
        source = "x == -" + "9" * 4500
        expected = ComparisonExpr(FieldRef(("x",)), "==", Literal(1 - 10**4500))
        self.assertEqual(parse(source), expected)

    def test_syntax_errors_report_offending_token_offset(self) -> None:
        cases = [
            ("", 0),
            ("  ", 2),
            ("x ==", 4),
            ("x <=   ", 7),
            ("x == [1]", 5),
            ("x in 1", 5),
            ("x contains []", 11),
            ("x in [1,]", 8),
            ("x in [[1]]", 6),
            ("(x == 1", 7),
            ("x in [1", 7),
            ("x in [1 2]", 8),
            ("x == 1 y == 2", 7),
            ("x == 1 == 2", 7),
            ("x. == 1", 3),
            ("x.null == 1", 2),
            ("x", 1),
            ("x == other", 5),
            ("x == 1 OR", 9),
        ]
        for source, position in cases:
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as error:
                    parse(source)
                self.assertEqual(error.exception.position, position)
                self.assertIsInstance(error.exception, FilterError)
                self.assertTrue(error.exception.message)


class EvaluatorTests(unittest.TestCase):
    def test_nested_mapping_lookup_distinguishes_null_and_missing(self) -> None:
        empty = defaultdict(lambda: {"city": None})
        cases = [
            (UserDict({"user": UserDict({"city": None})}), True),
            ({"user": {"city": ""}}, False),
            ({"user": {}}, False),
            ({"user": None}, False),
            ({"user": [{"city": None}]}, False),
            (empty, False),
        ]
        for record, has_null in cases:
            with self.subTest(record=record):
                self.assertIs(evaluate(parse("user.city == null"), record), has_null)
                self.assertIs(evaluate(parse("user.city != null"), record), not has_null)
        self.assertEqual(empty, {})

    def test_missing_field_for_each_comparison_operator(self) -> None:
        for comparison in ("== 1", "!= 1", "< 1", "<= 1", "> 1", ">= 1", "in [null]", "contains null"):
            with self.subTest(comparison=comparison):
                self.assertIs(evaluate(parse(f"x {comparison}"), {}), comparison.startswith("!="))

    def test_strict_equality_and_inequality(self) -> None:
        cases = [
            (True, "1", False),
            (False, "0", False),
            (True, "1.0", False),
            (1, "true", False),
            (0.0, "false", False),
            (1, "1.0", True),
            (1.0, "1", True),
            (True, "true", True),
            (False, "true", False),
            (None, "null", True),
            ("1", "1", False),
            (1, "'1'", False),
        ]
        for left, right, equal in cases:
            with self.subTest(left=left, right=right):
                self.assertIs(evaluate(parse(f"x == {right}"), {"x": left}), equal)
                self.assertIs(evaluate(parse(f"x != {right}"), {"x": left}), not equal)

    def test_numeric_and_string_ordering(self) -> None:
        for left, right in [(-2, "-1.5"), ("apple", "'banana'")]:
            for operator, expected in [("<", True), ("<=", True), (">", False), (">=", False)]:
                with self.subTest(left=left, operator=operator):
                    self.assertIs(evaluate(parse(f"x {operator} {right}"), {"x": left}), expected)
        for operator, expected in [("<", False), ("<=", True), (">", False), (">=", True)]:
            with self.subTest(operator=operator, case="equal"):
                self.assertIs(evaluate(parse(f"x {operator} 2.0"), {"x": 2}), expected)
        self.assertIs(evaluate(parse("x > 1"), {"x": 2}), True)

    def test_invalid_ordering_and_containment_raise_eval_error(self) -> None:
        cases = [
            (True, "< 2"), (2, "< false"), (None, "< 2"), (2, ">= null"),
            ("2", "> 1"), (2, "< '3'"), ([], "< 2"), ({}, "< 2"),
            (1, "contains 1"), (False, "contains false"), (None, "contains null"),
            ({"x": 1}, "contains 'x'"), ("abc", "contains 1"), ("abc", "contains null"),
        ]
        for left, comparison in cases:
            with self.subTest(left=left, comparison=comparison):
                with self.assertRaises(EvalError) as error:
                    evaluate(parse(f"x {comparison}"), {"x": left})
                self.assertIsInstance(error.exception, FilterError)
                self.assertTrue(error.exception.message)

    def test_membership_uses_strict_equality(self) -> None:
        cases = [
            (True, "[1, 1.0, 'true']", False), (1, "[true]", False),
            (1, "[false, 1.0, null]", True), (None, "[null]", True),
            ("one", "[1, 'one']", True), (False, "[]", False),
        ]
        for left, items, expected in cases:
            with self.subTest(left=left, items=items):
                self.assertIs(evaluate(parse(f"x in {items}"), {"x": left}), expected)

    def test_substring_and_sequence_containment(self) -> None:
        cases = [
            ("Python", "'yth'", True), ("Python", "'py'", False), ("", "''", True),
            ([True], "1", False), ([1, 0], "true", False), ([True, 1.0], "1", True),
            ((None, False), "0", False), ((None, False), "null", True), ((), "null", False),
            ([["cat"]], "'cat'", False),
        ]
        for left, item, expected in cases:
            with self.subTest(left=left, item=item):
                self.assertIs(evaluate(parse(f"x contains {item}"), {"x": left}), expected)

    def test_boolean_short_circuit_and_negation(self) -> None:
        record = {"x": 1, "invalid": None}
        for source, expected in [
            ("x==0 AND invalid>0", False),
            ("x==1 OR invalid>0", True),
            ("NOT (x==0 AND invalid>0)", True),
            ("NOT NOT (x==1 OR invalid>0)", True),
            ("NOT x==1", False),
        ]:
            with self.subTest(source=source):
                self.assertIs(evaluate(parse(source), record), expected)
        for source in ("x==1 AND invalid>0", "x==0 OR invalid>0", "invalid>0 OR x==1"):
            with self.subTest(source=source):
                with self.assertRaises(EvalError):
                    evaluate(parse(source), record)


class CompiledFilterTests(unittest.TestCase):
    def test_compile_match_and_filter_iterable_in_order(self) -> None:
        source = " status == 'active' AND score >= 10 "
        compiled = compile_filter(source)
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, source)
        self.assertEqual(compiled.ast, parse(source))
        first = {"status": "active", "score": 15}
        second = UserDict({"status": "active", "score": 10})
        rejected = {"status": "inactive", "score": 30}
        self.assertTrue(compiled.matches(first))
        self.assertFalse(compiled.matches(rejected))
        records = (record for record in [first, rejected, {}, second, first])
        matches = compiled.filter_records(records)
        self.assertEqual(matches, [first, second, first])
        self.assertIs(matches[0], first)
        self.assertIs(matches[1], second)
        self.assertEqual(compiled.filter_records([]), [])

    def test_compile_and_filter_propagate_errors(self) -> None:
        for source, error in [("x = 1", LexError), ("x ==", ParseError)]:
            with self.subTest(source=source):
                with self.assertRaises(error):
                    compile_filter(source)
        compiled = compile_filter("x > 0")
        with self.assertRaises(EvalError):
            compiled.matches({"x": "1"})
        with self.assertRaises(EvalError):
            compiled.filter_records([{"x": 1}, {"x": None}])

    def test_tokens_ast_and_compiled_filters_are_immutable(self) -> None:
        compiled = compile_filter("NOT (x in [1] AND y == 'ok')")
        unary = compiled.ast
        binary = unary.operand
        comparison = binary.left
        items = comparison.value
        for obj, attribute in [
            (tokenize("x")[0], "value"), (compiled, "source"), (unary, "operand"),
            (binary, "right"), (comparison, "field"), (comparison.field, "path"),
            (items, "items"), (items.items[0], "value"),
        ]:
            with self.subTest(node=type(obj).__name__):
                with self.assertRaises(FrozenInstanceError):
                    setattr(obj, attribute, None)
