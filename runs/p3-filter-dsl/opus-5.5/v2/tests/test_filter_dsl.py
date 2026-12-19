"""Tests for the filter DSL lexer, parser and evaluator."""

import unittest
from collections.abc import Mapping
from typing import Any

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


def types_of(source: str) -> list[TokenType]:
    return [token.type for token in tokenize(source)]


def cmp(path: str, operator: str, value: Any) -> ComparisonExpr:
    rhs = ListLiteral(tuple(Literal(item) for item in value)) if isinstance(value, list) else Literal(value)
    return ComparisonExpr(FieldRef(tuple(path.split("."))), operator, rhs)


def matches(source: str, record: Mapping[str, Any]) -> bool:
    return evaluate(parse(source), record)


class PublicApiTests(unittest.TestCase):
    def test_exports_every_public_symbol(self) -> None:
        expected = {
            "FilterError", "LexError", "ParseError", "EvalError", "TokenType", "Token",
            "tokenize", "FieldRef", "Literal", "ListLiteral", "ComparisonExpr", "UnaryExpr",
            "BinaryExpr", "Expr", "parse", "evaluate", "CompiledFilter", "compile_filter",
        }
        self.assertEqual(set(filter_dsl.__all__), expected)
        for name in expected:
            self.assertTrue(hasattr(filter_dsl, name), name)

    def test_error_hierarchy_and_attributes(self) -> None:
        for error_type in (LexError, ParseError, EvalError):
            self.assertTrue(issubclass(error_type, FilterError))
        self.assertTrue(issubclass(FilterError, Exception))

        lex_error = LexError("bad", 3)
        parse_error = ParseError("worse", 7)
        eval_error = EvalError("worst")
        self.assertEqual((lex_error.message, lex_error.position), ("bad", 3))
        self.assertEqual((parse_error.message, parse_error.position), ("worse", 7))
        self.assertEqual(eval_error.message, "worst")

    def test_ast_nodes_and_tokens_are_immutable(self) -> None:
        for node, attribute in (
            (Token(T.IDENT, "a", 0), "value"),
            (FieldRef(("a",)), "path"),
            (Literal(1), "value"),
            (ListLiteral(()), "items"),
            (cmp("a", "==", 1), "operator"),
            (UnaryExpr("NOT", cmp("a", "==", 1)), "operator"),
            (BinaryExpr("AND", cmp("a", "==", 1), cmp("b", "==", 2)), "operator"),
            (compile_filter("a == 1"), "source"),
        ):
            with self.subTest(node=node), self.assertRaises(AttributeError):
                setattr(node, attribute, None)


class LexerTests(unittest.TestCase):
    def test_appends_eof_token(self) -> None:
        self.assertEqual(tokenize(""), [Token(T.EOF, "", 0)])
        self.assertEqual(tokenize("  \t\n\r "), [Token(T.EOF, "", 6)])
        self.assertEqual(tokenize("a")[-1], Token(T.EOF, "", 1))

    def test_punctuation_and_operators(self) -> None:
        self.assertEqual(
            tokenize("()[],.==!=<=>=<>"),
            [
                Token(T.LPAREN, "(", 0),
                Token(T.RPAREN, ")", 1),
                Token(T.LBRACKET, "[", 2),
                Token(T.RBRACKET, "]", 3),
                Token(T.COMMA, ",", 4),
                Token(T.DOT, ".", 5),
                Token(T.EQ, "==", 6),
                Token(T.NEQ, "!=", 8),
                Token(T.LTE, "<=", 10),
                Token(T.GTE, ">=", 12),
                Token(T.LT, "<", 14),
                Token(T.GT, ">", 15),
                Token(T.EOF, "", 16),
            ],
        )

    def test_identifiers(self) -> None:
        self.assertEqual(
            tokenize("_a A1_b z9 andy notes"),
            [
                Token(T.IDENT, "_a", 0),
                Token(T.IDENT, "A1_b", 3),
                Token(T.IDENT, "z9", 8),
                Token(T.IDENT, "andy", 11),
                Token(T.IDENT, "notes", 16),
                Token(T.EOF, "", 21),
            ],
        )

    def test_keywords_are_case_insensitive(self) -> None:
        cases = [
            ("AND", T.AND, "AND"), ("and", T.AND, "and"), ("AnD", T.AND, "AnD"),
            ("OR", T.OR, "OR"), ("or", T.OR, "or"),
            ("NOT", T.NOT, "NOT"), ("Not", T.NOT, "Not"),
            ("IN", T.IN, "IN"), ("in", T.IN, "in"),
            ("CONTAINS", T.CONTAINS, "CONTAINS"), ("contains", T.CONTAINS, "contains"),
            ("true", T.BOOL, "true"), ("TRUE", T.BOOL, "true"), ("True", T.BOOL, "true"),
            ("false", T.BOOL, "false"), ("FaLsE", T.BOOL, "false"),
            ("null", T.NULL, "null"), ("NULL", T.NULL, "null"), ("Null", T.NULL, "null"),
        ]
        for source, token_type, value in cases:
            with self.subTest(source=source):
                self.assertEqual(tokenize(source), [Token(token_type, value, 0), Token(T.EOF, "", len(source))])

    def test_strings(self) -> None:
        cases = [
            ('"hello"', "hello"),
            ("'hello'", "hello"),
            ('""', ""),
            ("'it\"s'", 'it"s'),
            ('"it\'s"', "it's"),
            (r'"a\\b"', "a\\b"),
            (r'"say \"hi\""', 'say "hi"'),
            (r"'don\'t'", "don't"),
            (r"'\"'", '"'),
            (r'"\'"', "'"),
            (r'"line\nbreak"', "line\nbreak"),
            (r"'tab\there'", "tab\there"),
            ('"with space and == ops"', "with space and == ops"),
        ]
        for source, value in cases:
            with self.subTest(source=source):
                self.assertEqual(tokenize(source), [Token(T.STRING, value, 0), Token(T.EOF, "", len(source))])

    def test_string_position_is_opening_quote(self) -> None:
        self.assertEqual(tokenize("x == 'v'")[2], Token(T.STRING, "v", 5))

    def test_numbers(self) -> None:
        for source in ("0", "42", "-7", "3.14", "-0.5", "007", "10.250"):
            with self.subTest(source=source):
                self.assertEqual(tokenize(source), [Token(T.NUMBER, source, 0), Token(T.EOF, "", len(source))])

    def test_mixed_expression(self) -> None:
        self.assertEqual(
            types_of("user.age >= -18 and tags contains 'x' OR NOT id in [1, 2.5]"),
            [
                T.IDENT, T.DOT, T.IDENT, T.GTE, T.NUMBER, T.AND, T.IDENT, T.CONTAINS, T.STRING,
                T.OR, T.NOT, T.IDENT, T.IN, T.LBRACKET, T.NUMBER, T.COMMA, T.NUMBER, T.RBRACKET, T.EOF,
            ],
        )
        self.assertEqual(types_of("a<1"), [T.IDENT, T.LT, T.NUMBER, T.EOF])

    def test_lex_errors_report_exact_position(self) -> None:
        cases = [
            ('"abc', 0),
            ("x == 'abc", 5),
            ('x == "abc\'', 5),
            ('"abc\\', 0),
            (r'"a\xb"', 2),
            (r"x == 'ok\q'", 8),
            ("=", 0),
            ("a = 1", 2),
            ("!", 0),
            ("a ! b", 2),
            ("-", 0),
            ("a == -", 5),
            ("-x", 0),
            ("- 1", 0),
            ("3.", 1),
            ("x == 3.", 6),
            ("3.x", 1),
            ("@", 0),
            ("a == 1 # b", 7),
            ("a == {", 5),
            ("café", 3),
            ("é", 0),
            ("a\x0b", 1),
        ]
        for source, position in cases:
            with self.subTest(source=source):
                with self.assertRaises(LexError) as context:
                    tokenize(source)
                self.assertEqual(context.exception.position, position)
                self.assertIsInstance(context.exception, FilterError)


class ParserTests(unittest.TestCase):
    def test_comparison_operators_and_literals(self) -> None:
        cases = [
            ("a == 1", cmp("a", "==", 1)),
            ("a != -2", cmp("a", "!=", -2)),
            ("a < 1.5", cmp("a", "<", 1.5)),
            ("a <= -0.5", cmp("a", "<=", -0.5)),
            ("a > 'x'", cmp("a", ">", "x")),
            ('a >= "y"', cmp("a", ">=", "y")),
            ("a == true", cmp("a", "==", True)),
            ("a == FALSE", cmp("a", "==", False)),
            ("a == null", cmp("a", "==", None)),
            ("a contains 'z'", cmp("a", "contains", "z")),
            ("a CONTAINS 3", cmp("a", "contains", 3)),
            ("a IN [1]", cmp("a", "in", [1])),
        ]
        for source, expected in cases:
            with self.subTest(source=source):
                self.assertEqual(parse(source), expected)

    def test_number_literal_types(self) -> None:
        for source, value, value_type in (("a == 3", 3, int), ("a == 3.0", 3.0, float), ("a == -0", 0, int)):
            with self.subTest(source=source):
                expr = parse(source)
                assert isinstance(expr, ComparisonExpr) and isinstance(expr.value, Literal)
                literal = expr.value
                self.assertEqual(literal.value, value)
                self.assertIs(type(literal.value), value_type)

    def test_dotted_field_paths(self) -> None:
        self.assertEqual(parse("a.b.c == 1"), cmp("a.b.c", "==", 1))
        self.assertEqual(parse("a . b == 1"), cmp("a.b", "==", 1))

    def test_in_lists(self) -> None:
        self.assertEqual(parse("a in []"), ComparisonExpr(FieldRef(("a",)), "in", ListLiteral(())))
        self.assertEqual(parse("a in ['x', 2, -3.5, true, null]"), cmp("a", "in", ["x", 2, -3.5, True, None]))

    def test_precedence_not_over_and_over_or(self) -> None:
        a, b, c = cmp("a", "==", 1), cmp("b", "==", 2), cmp("c", "==", 3)
        cases = [
            ("a == 1 OR b == 2 AND c == 3", BinaryExpr("OR", a, BinaryExpr("AND", b, c))),
            ("a == 1 AND b == 2 OR c == 3", BinaryExpr("OR", BinaryExpr("AND", a, b), c)),
            ("NOT a == 1 AND b == 2", BinaryExpr("AND", UnaryExpr("NOT", a), b)),
            ("a == 1 or not b == 2", BinaryExpr("OR", a, UnaryExpr("NOT", b))),
            ("(a == 1 OR b == 2) AND c == 3", BinaryExpr("AND", BinaryExpr("OR", a, b), c)),
            ("NOT (a == 1 OR b == 2)", UnaryExpr("NOT", BinaryExpr("OR", a, b))),
        ]
        for source, expected in cases:
            with self.subTest(source=source):
                self.assertEqual(parse(source), expected)

    def test_left_associativity(self) -> None:
        a, b, c = cmp("a", "==", 1), cmp("b", "==", 2), cmp("c", "==", 3)
        self.assertEqual(parse("a == 1 AND b == 2 AND c == 3"), BinaryExpr("AND", BinaryExpr("AND", a, b), c))
        self.assertEqual(parse("a == 1 OR b == 2 or c == 3"), BinaryExpr("OR", BinaryExpr("OR", a, b), c))

    def test_nested_parentheses_and_chained_not(self) -> None:
        a, b = cmp("a", "==", 1), cmp("b", "==", 2)
        self.assertEqual(parse("((a == 1))"), a)
        self.assertEqual(parse("(a == 1 AND (b == 2 OR (a == 1)))"), BinaryExpr("AND", a, BinaryExpr("OR", b, a)))
        self.assertEqual(parse("NOT NOT a == 1"), UnaryExpr("NOT", UnaryExpr("NOT", a)))
        self.assertEqual(parse("not NOT not (a == 1)"), UnaryExpr("NOT", UnaryExpr("NOT", UnaryExpr("NOT", a))))

    def test_operator_normalization(self) -> None:
        self.assertEqual(
            parse("not x IN [1] and y Contains 'a' Or z == 1"),
            BinaryExpr(
                "OR",
                BinaryExpr("AND", UnaryExpr("NOT", cmp("x", "in", [1])), cmp("y", "contains", "a")),
                cmp("z", "==", 1),
            ),
        )

    def test_parse_errors_report_offending_token_position(self) -> None:
        cases = [
            ("", 0),
            ("   ", 3),
            ("a", 1),
            ("a ==", 4),
            ("a == ", 5),
            ("a in", 4),
            ("a == [1]", 5),
            ("a contains [1]", 11),
            ("a == b", 5),
            ("a in 1", 5),
            ("a in 'x'", 5),
            ("a in [1,]", 8),
            ("a in [,]", 6),
            ("a in [1 2]", 8),
            ("a in [1", 7),
            ("a in [b]", 6),
            ("(a == 1", 7),
            ("((a == 1)", 9),
            ("a == 1)", 6),
            ("a == 1 b == 2", 7),
            ("a == 1 1", 7),
            ("a == 1 AND", 10),
            ("OR a == 1", 0),
            ("a == 1 AND OR b == 2", 11),
            ("NOT", 3),
            ("()", 1),
            ("a. == 1", 3),
            ("a.b.", 4),
            (".a == 1", 0),
            ("a == == 1", 5),
            ("a 1", 2),
            ("1 == a", 0),
            ("true == a", 0),
            ("a == 1 NOT", 7),
            ("[1] == a", 0),
        ]
        for source, position in cases:
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as context:
                    parse(source)
                self.assertEqual(context.exception.position, position)
                self.assertIsInstance(context.exception, FilterError)

    def test_lex_errors_propagate(self) -> None:
        with self.assertRaises(LexError) as context:
            parse("a == 'open")
        self.assertEqual(context.exception.position, 5)


class FieldResolutionTests(unittest.TestCase):
    def test_nested_lookup(self) -> None:
        record = {"user": {"profile": {"age": 30}, "name": "ann"}, "flat": 1}
        cases = [
            ("user.profile.age == 30", True),
            ("user.name == 'ann'", True),
            ("flat == 1", True),
            ("user.profile.missing == null", False),
            ("user.profile.missing != null", True),
            ("user.name.first == 'a'", False),
            ("flat.x == 1", False),
            ("nope.deeper == 1", False),
        ]
        for source, expected in cases:
            with self.subTest(source=source):
                self.assertIs(matches(source, record), expected)

    def test_non_mapping_intermediate_is_missing(self) -> None:
        record = {"items": [{"a": 1}], "none": None}
        self.assertFalse(matches("items.a == 1", record))
        self.assertFalse(matches("none.a == null", record))
        self.assertTrue(matches("none.a != null", record))


class EqualityTests(unittest.TestCase):
    def test_missing_versus_null(self) -> None:
        cases = [
            ({}, "x == null", False),
            ({}, "x != null", True),
            ({}, "x == 1", False),
            ({}, "x != 1", True),
            ({}, "x == 'a'", False),
            ({}, "x != false", True),
            ({"x": None}, "x == null", True),
            ({"x": None}, "x != null", False),
            ({"x": None}, "x == 0", False),
            ({"x": None}, "x == false", False),
            ({"x": None}, "x != ''", True),
            ({"x": 0}, "x == null", False),
        ]
        for record, source, expected in cases:
            with self.subTest(record=record, source=source):
                self.assertIs(matches(source, record), expected)

    def test_strict_bool_versus_number(self) -> None:
        cases = [
            (True, "x == 1", False),
            (True, "x != 1", True),
            (False, "x == 0", False),
            (False, "x != 0", True),
            (True, "x == 1.0", False),
            (False, "x == 0.0", False),
            (1, "x == true", False),
            (0, "x == false", False),
            (1.0, "x == true", False),
            (True, "x == true", True),
            (False, "x == false", True),
            (True, "x == false", False),
            (1, "x == 1.0", True),
            (1.0, "x == 1", True),
            (2, "x != 2.0", False),
            ("1", "x == 1", False),
            ("a", "x == 'a'", True),
        ]
        for value, source, expected in cases:
            with self.subTest(value=value, source=source):
                self.assertIs(matches(source, {"x": value}), expected)


class OrderingTests(unittest.TestCase):
    def test_numeric_and_string_ordering(self) -> None:
        cases = [
            (5, "x < 10", True),
            (5, "x < 5", False),
            (5, "x <= 5", True),
            (5, "x > 4.5", True),
            (5.5, "x >= 5.5", True),
            (-1, "x > -0.5", False),
            (2, "x >= 3", False),
            ("apple", "x < 'banana'", True),
            ("b", "x <= 'b'", True),
            ("b", "x > 'B'", True),
            ("abc", "x >= 'abd'", False),
        ]
        for value, source, expected in cases:
            with self.subTest(value=value, source=source):
                self.assertIs(matches(source, {"x": value}), expected)

    def test_missing_field_is_false(self) -> None:
        for operator in ("<", "<=", ">", ">="):
            with self.subTest(operator=operator):
                self.assertFalse(matches(f"x {operator} 1", {}))
                self.assertFalse(matches(f"x.y {operator} 'a'", {"x": 3}))

    def test_invalid_types_raise_eval_error(self) -> None:
        cases = [
            (None, "x < 1"),
            (1, "x < null"),
            (None, "x > null"),
            (True, "x > 0"),
            (1, "x > false"),
            (True, "x >= true"),
            ("a", "x < 1"),
            (1, "x <= 'a'"),
            ([1], "x < 2"),
            ({"a": 1}, "x >= 1"),
            ((1,), "x > 0"),
        ]
        for value, source in cases:
            with self.subTest(value=value, source=source):
                with self.assertRaises(EvalError):
                    matches(source, {"x": value})


class MembershipTests(unittest.TestCase):
    def test_in_uses_strict_equality(self) -> None:
        cases = [
            ({"x": 2}, "x in [1, 2, 3]", True),
            ({"x": 2.0}, "x in [1, 2]", True),
            ({"x": 4}, "x in [1, 2, 3]", False),
            ({"x": "b"}, "x in ['a', 'b']", True),
            ({"x": True}, "x in [1, 0]", False),
            ({"x": False}, "x in [0]", False),
            ({"x": 1}, "x in [true]", False),
            ({"x": True}, "x in [true]", True),
            ({"x": None}, "x in [null]", True),
            ({"x": None}, "x in [0, false, '']", False),
            ({"x": 1}, "x in []", False),
            ({}, "x in [null]", False),
            ({}, "x in []", False),
        ]
        for record, source, expected in cases:
            with self.subTest(record=record, source=source):
                self.assertIs(matches(source, record), expected)


class ContainmentTests(unittest.TestCase):
    def test_string_and_sequence_containment(self) -> None:
        cases = [
            ("hello world", "x contains 'lo w'", True),
            ("hello", "x contains ''", True),
            ("hello", "x contains 'z'", False),
            (["a", "b"], "x contains 'b'", True),
            (["a", "b"], "x contains 'c'", False),
            ([1, 2], "x contains 2.0", True),
            ([1, 0], "x contains true", False),
            ([1, 0], "x contains false", False),
            ([True], "x contains 1", False),
            ([True], "x contains true", True),
            ([None], "x contains null", True),
            ((1, "z"), "x contains 'z'", True),
            ((), "x contains 1", False),
            ([], "x contains null", False),
        ]
        for value, source, expected in cases:
            with self.subTest(value=value, source=source):
                self.assertIs(matches(source, {"x": value}), expected)

    def test_missing_field_is_false(self) -> None:
        self.assertFalse(matches("x contains 'a'", {}))
        self.assertFalse(matches("x.y contains 1", {"x": [1]}))

    def test_invalid_types_raise_eval_error(self) -> None:
        cases = [
            ("abc", "x contains 1"),
            ("abc", "x contains null"),
            ("true", "x contains true"),
            (5, "x contains 5"),
            (True, "x contains true"),
            (None, "x contains null"),
            ({"a": 1}, "x contains 'a'"),
            (1.5, "x contains 1.5"),
        ]
        for value, source in cases:
            with self.subTest(value=value, source=source):
                with self.assertRaises(EvalError):
                    matches(source, {"x": value})


class BooleanLogicTests(unittest.TestCase):
    def test_truth_tables(self) -> None:
        for a in (True, False):
            for b in (True, False):
                record = {"a": a, "b": b}
                with self.subTest(a=a, b=b):
                    self.assertIs(matches("a == true AND b == true", record), a and b)
                    self.assertIs(matches("a == true OR b == true", record), a or b)
                    self.assertIs(matches("NOT a == true", record), not a)
                    self.assertIs(matches("NOT NOT a == true", record), a)

    def test_and_short_circuits_on_false(self) -> None:
        source = "a == 1 AND bad < 1"
        self.assertFalse(matches(source, {"a": 2, "bad": None}))
        with self.assertRaises(EvalError):
            matches(source, {"a": 1, "bad": None})

    def test_or_short_circuits_on_true(self) -> None:
        source = "a == 1 OR bad contains 1"
        self.assertTrue(matches(source, {"a": 1, "bad": 5}))
        with self.assertRaises(EvalError):
            matches(source, {"a": 2, "bad": 5})

    def test_left_operand_is_always_evaluated(self) -> None:
        with self.assertRaises(EvalError):
            matches("bad < 1 AND a == 1", {"a": 2, "bad": True})
        with self.assertRaises(EvalError):
            matches("bad < 1 OR a == 1", {"a": 1, "bad": True})

    def test_evaluate_accepts_hand_built_ast(self) -> None:
        expr = BinaryExpr("OR", UnaryExpr("NOT", cmp("a", "==", 1)), cmp("b", "in", [2, 3]))
        self.assertTrue(evaluate(expr, {"a": 2}))
        self.assertTrue(evaluate(expr, {"a": 1, "b": 3}))
        self.assertFalse(evaluate(expr, {"a": 1, "b": 4}))


class CompiledFilterTests(unittest.TestCase):
    RECORDS: list[dict[str, Any]] = [
        {"name": "ann", "age": 31, "tags": ["admin", "dev"], "address": {"city": "Oslo"}},
        {"name": "bob", "age": 17, "tags": ["dev"], "address": {"city": "Rome"}},
        {"name": "cy", "age": 45, "tags": [], "address": None},
        {"name": "dee", "tags": ["ops"]},
    ]

    def test_compile_filter_returns_source_and_ast(self) -> None:
        compiled = compile_filter("age >= 18")
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, "age >= 18")
        self.assertEqual(compiled.ast, parse("age >= 18"))

    def test_matches(self) -> None:
        compiled = compile_filter("age >= 18 AND tags contains 'admin'")
        self.assertEqual([compiled.matches(record) for record in self.RECORDS], [True, False, False, False])

    def test_filter_records(self) -> None:
        cases = [
            ("age >= 18", ["ann", "cy"]),
            ("NOT age >= 18", ["bob", "dee"]),
            ("address.city in ['Oslo', 'Rome']", ["ann", "bob"]),
            ("address == null", ["cy"]),
            ("address != null", ["ann", "bob", "dee"]),
            ("tags contains 'dev' OR name == 'dee'", ["ann", "bob", "dee"]),
            ("(age < 20 OR age > 40) AND NOT tags contains 'ops'", ["bob", "cy"]),
            ("name contains 'z'", []),
        ]
        for source, names in cases:
            with self.subTest(source=source):
                result = compile_filter(source).filter_records(self.RECORDS)
                self.assertIsInstance(result, list)
                self.assertEqual([record["name"] for record in result], names)

    def test_filter_records_accepts_any_iterable_and_keeps_identity(self) -> None:
        compiled = compile_filter("age > 40")
        result = compiled.filter_records(record for record in self.RECORDS)
        self.assertEqual(len(result), 1)
        self.assertIs(result[0], self.RECORDS[2])
        self.assertEqual(compiled.filter_records([]), [])

    def test_filter_records_propagates_eval_errors(self) -> None:
        with self.assertRaises(EvalError):
            compile_filter("name > 1").filter_records(self.RECORDS)

    def test_compile_filter_raises_syntax_errors(self) -> None:
        with self.assertRaises(ParseError):
            compile_filter("age >=")
        with self.assertRaises(LexError):
            compile_filter("age = 1")


if __name__ == "__main__":
    unittest.main()
