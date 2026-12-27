import unittest

from filter_dsl import (
    BinaryExpr,
    ComparisonExpr,
    EvalError,
    FieldRef,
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


def build_comparison(field_name: str) -> ComparisonExpr:
    return ComparisonExpr(FieldRef((field_name,)), "==", Literal(1))


def evaluate_source(source: str, record: dict) -> bool:
    expr = parse(source)
    return evaluate(expr, record)


class LexerTokenTest(unittest.TestCase):
    def test_tokenizes_every_token_type_with_positions(self):
        source = 'a.b\t==\n"s"\r!= 1 < <= > >= ( ) [ ] , true null AND OR NOT IN CONTAINS'

        tokens = tokenize(source)

        expected_pairs = [
            (TokenType.IDENT, "a"),
            (TokenType.DOT, "."),
            (TokenType.IDENT, "b"),
            (TokenType.EQ, "=="),
            (TokenType.STRING, "s"),
            (TokenType.NEQ, "!="),
            (TokenType.NUMBER, "1"),
            (TokenType.LT, "<"),
            (TokenType.LTE, "<="),
            (TokenType.GT, ">"),
            (TokenType.GTE, ">="),
            (TokenType.LPAREN, "("),
            (TokenType.RPAREN, ")"),
            (TokenType.LBRACKET, "["),
            (TokenType.RBRACKET, "]"),
            (TokenType.COMMA, ","),
            (TokenType.BOOL, "true"),
            (TokenType.NULL, "null"),
            (TokenType.AND, "AND"),
            (TokenType.OR, "OR"),
            (TokenType.NOT, "NOT"),
            (TokenType.IN, "IN"),
            (TokenType.CONTAINS, "CONTAINS"),
            (TokenType.EOF, ""),
        ]
        token_pairs = [(token.type, token.value) for token in tokens]
        self.assertEqual(token_pairs, expected_pairs)
        first_positions = [token.position for token in tokens[:6]]
        self.assertEqual(first_positions, [0, 1, 2, 4, 7, 11])
        self.assertEqual(tokens[-1], Token(TokenType.EOF, "", len(source)))

    def test_matches_keywords_case_insensitively(self):
        cases = [
            ("aNd", TokenType.AND),
            ("oR", TokenType.OR),
            ("nOt", TokenType.NOT),
            ("In", TokenType.IN),
            ("Contains", TokenType.CONTAINS),
            ("TRUE", TokenType.BOOL),
            ("False", TokenType.BOOL),
            ("NuLL", TokenType.NULL),
        ]

        for source, token_type in cases:
            with self.subTest(source=source):
                keyword_token = tokenize(source)[0]

                self.assertEqual(keyword_token.type, token_type)

    def test_normalizes_bool_and_null_values(self):
        tokens = tokenize("TRUE False NULL")

        token_values = [token.value for token in tokens[:-1]]
        self.assertEqual(token_values, ["true", "false", "null"])

    def test_unescapes_quoted_strings(self):
        cases = [
            (r'"a\\b"', "a\\b"),
            (r'"a\"b"', 'a"b'),
            (r"'a\'b'", "a'b"),
            (r'"a\nb"', "a\nb"),
            (r"'a\tb'", "a\tb"),
        ]

        for source, string_value in cases:
            with self.subTest(source=source):
                string_token = tokenize(source)[0]

                self.assertEqual(string_token, Token(TokenType.STRING, string_value, 0))

    def test_tokenizes_signed_integers_and_floats(self):
        tokens = tokenize("0 42 -7 3.14 -0.5")

        number_values = [token.value for token in tokens[:-1]]
        self.assertEqual(number_values, ["0", "42", "-7", "3.14", "-0.5"])


class LexerErrorTest(unittest.TestCase):
    def test_reports_error_position(self):
        cases = [
            ('x == "abc', 5),
            (r'"ab\q"', 3),
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == 3.", 6),
            ("x @ 1", 2),
        ]

        for source, position in cases:
            with self.subTest(source=source):
                with self.assertRaises(LexError) as raised:
                    tokenize(source)

                self.assertEqual(raised.exception.position, position)


class ParserStructureTest(unittest.TestCase):
    def test_binds_not_tighter_than_and_tighter_than_or(self):
        expr = parse("a == 1 OR NOT b == 1 AND c == 1")

        negated_b = UnaryExpr("NOT", build_comparison("b"))
        conjunction = BinaryExpr("AND", negated_b, build_comparison("c"))
        self.assertEqual(expr, BinaryExpr("OR", build_comparison("a"), conjunction))

    def test_associates_binary_operators_to_the_left(self):
        for operator in ("AND", "OR"):
            with self.subTest(operator=operator):
                expr = parse(f"a == 1 {operator} b == 1 {operator} c == 1")

                left = BinaryExpr(operator, build_comparison("a"), build_comparison("b"))
                self.assertEqual(expr, BinaryExpr(operator, left, build_comparison("c")))

    def test_honors_nested_parentheses(self):
        expr = parse("((a == 1 OR b == 1)) AND c == 1")

        disjunction = BinaryExpr("OR", build_comparison("a"), build_comparison("b"))
        self.assertEqual(expr, BinaryExpr("AND", disjunction, build_comparison("c")))

    def test_parses_chained_not(self):
        expr = parse("not not a == 1")

        inner_negation = UnaryExpr("NOT", build_comparison("a"))
        self.assertEqual(expr, UnaryExpr("NOT", inner_negation))

    def test_parses_dotted_field_path(self):
        expr = parse("user.address.city == 'x'")

        self.assertEqual(expr.field, FieldRef(("user", "address", "city")))

    def test_parses_in_lists(self):
        cases = [
            ("x in []", ()),
            ("x IN [1, 'a', null]", (Literal(1), Literal("a"), Literal(None))),
        ]

        for source, items in cases:
            with self.subTest(source=source):
                expr = parse(source)

                expected_expr = ComparisonExpr(FieldRef(("x",)), "in", ListLiteral(items))
                self.assertEqual(expr, expected_expr)

    def test_converts_number_literals_by_decimal_point(self):
        integer_expr = parse("x == -7")
        float_expr = parse("x == 2.0")

        self.assertIs(type(integer_expr.value.value), int)
        self.assertIs(type(float_expr.value.value), float)


class ParserErrorTest(unittest.TestCase):
    def test_reports_offending_token_position(self):
        cases = [
            ("", 0),
            ("x ==", 4),
            ("x == [1]", 5),
            ("x in 1", 5),
            ("x in [1,]", 8),
            ("(x == 1", 7),
            ("x in [1", 7),
            ("x == 1 y", 7),
        ]

        for source, position in cases:
            with self.subTest(source=source):
                with self.assertRaises(ParseError) as raised:
                    parse(source)

                self.assertEqual(raised.exception.position, position)


class FieldResolutionTest(unittest.TestCase):
    def test_resolves_nested_field(self):
        record = {"user": {"address": {"city": "Oslo"}}}

        is_match = evaluate_source("user.address.city == 'Oslo'", record)

        self.assertIs(is_match, True)

    def test_treats_non_mapping_step_as_missing(self):
        record = {"user": "name"}

        is_match = evaluate_source("user.name == null", record)

        self.assertIs(is_match, False)


class EqualityTest(unittest.TestCase):
    def test_distinguishes_bool_from_numbers(self):
        cases = [
            ("x == 1", True),
            ("x == 1.0", True),
            ("x == 0", False),
            ("x == true", 1),
            ("x == false", 0),
        ]

        for source, field_value in cases:
            with self.subTest(source=source, field_value=field_value):
                is_match = evaluate_source(source, {"x": field_value})

                self.assertIs(is_match, False)

    def test_equates_int_with_float(self):
        is_match = evaluate_source("x == 1.0", {"x": 1})

        self.assertIs(is_match, True)

    def test_missing_field_is_never_equal(self):
        is_match = evaluate_source("x == null", {})

        self.assertIs(is_match, False)

    def test_missing_field_is_always_unequal(self):
        is_match = evaluate_source("x != null", {})

        self.assertIs(is_match, True)

    def test_present_none_equals_null(self):
        record = {"x": None}

        is_equal = evaluate_source("x == null", record)
        is_unequal = evaluate_source("x != null", record)

        self.assertIs(is_equal, True)
        self.assertIs(is_unequal, False)


class OrderingTest(unittest.TestCase):
    def test_orders_numbers_and_strings(self):
        cases = [
            ("x < 2.5", 2, True),
            ("x <= 2", 2, True),
            ("x > 2", 2, False),
            ("x >= 3", 2.5, False),
            ("x < 'b'", "a", True),
        ]

        for source, field_value, expected_match in cases:
            with self.subTest(source=source):
                is_match = evaluate_source(source, {"x": field_value})

                self.assertIs(is_match, expected_match)

    def test_missing_field_is_not_ordered(self):
        is_match = evaluate_source("x < 1", {})

        self.assertIs(is_match, False)

    def test_rejects_unorderable_operands(self):
        cases = [
            ("x < 1", None),
            ("x < 1", True),
            ("x < true", 0),
            ("x < 1", "a"),
            ("x < 'a'", 1),
            ("x < 1", [0]),
            ("x < 1", {}),
        ]

        for source, field_value in cases:
            with self.subTest(source=source, field_value=field_value):
                expr = parse(source)

                with self.assertRaises(EvalError):
                    evaluate(expr, {"x": field_value})


class MembershipTest(unittest.TestCase):
    def test_uses_strict_equality_for_in(self):
        cases = [
            (1.0, True),
            (True, False),
            ("1", False),
        ]

        for field_value, expected_match in cases:
            with self.subTest(field_value=field_value):
                is_match = evaluate_source("x in [0, 1]", {"x": field_value})

                self.assertIs(is_match, expected_match)

    def test_missing_field_is_not_a_member(self):
        is_match = evaluate_source("x in [null]", {})

        self.assertIs(is_match, False)


class ContainmentTest(unittest.TestCase):
    def test_finds_substring(self):
        is_match = evaluate_source("x contains 'ell'", {"x": "hello"})

        self.assertIs(is_match, True)

    def test_searches_lists_and_tuples_with_strict_equality(self):
        cases = [
            ([0, 1], True),
            ((1.0,), True),
            ([True], False),
            ((), False),
        ]

        for field_value, expected_match in cases:
            with self.subTest(field_value=field_value):
                is_match = evaluate_source("x contains 1", {"x": field_value})

                self.assertIs(is_match, expected_match)

    def test_missing_field_contains_nothing(self):
        is_match = evaluate_source("x contains null", {})

        self.assertIs(is_match, False)

    def test_rejects_invalid_operands(self):
        cases = [
            ("x contains 1", "a1"),
            ("x contains '1'", 1),
            ("x contains '1'", True),
            ("x contains '1'", None),
            ("x contains '1'", {"1": 1}),
        ]

        for source, field_value in cases:
            with self.subTest(source=source, field_value=field_value):
                expr = parse(source)

                with self.assertRaises(EvalError):
                    evaluate(expr, {"x": field_value})


class BooleanOperatorTest(unittest.TestCase):
    def test_negates_operand(self):
        is_match = evaluate_source("NOT x == 1", {"x": 1})

        self.assertIs(is_match, False)

    def test_and_skips_right_side_after_false(self):
        is_match = evaluate_source("x == 2 AND x < 'a'", {"x": 1})

        self.assertIs(is_match, False)

    def test_or_skips_right_side_after_true(self):
        is_match = evaluate_source("x == 1 OR x < 'a'", {"x": 1})

        self.assertIs(is_match, True)


class CompiledFilterTest(unittest.TestCase):
    def test_keeps_source_and_ast(self):
        compiled_filter = compile_filter("a == 1")

        self.assertEqual(compiled_filter.source, "a == 1")
        self.assertEqual(compiled_filter.ast, build_comparison("a"))

    def test_matches_single_record(self):
        compiled_filter = compile_filter("a == 1")

        is_match = compiled_filter.matches({"a": 1})

        self.assertIs(is_match, True)

    def test_filters_records_in_order(self):
        compiled_filter = compile_filter("a > 1")
        records = [{"a": 3}, {"a": 1}, {}, {"a": 2}]

        matched_records = compiled_filter.filter_records(iter(records))

        self.assertEqual(matched_records, [{"a": 3}, {"a": 2}])


class DeepInputTest(unittest.TestCase):
    def test_accepts_100_nested_parentheses(self):
        source = "(" * 100 + "a == 1" + ")" * 100

        expr = parse(source)

        self.assertEqual(expr, build_comparison("a"))

    def test_rejects_101st_nested_parenthesis(self):
        source = "(" * 101 + "a == 1" + ")" * 101

        with self.assertRaises(ParseError) as raised:
            parse(source)

        self.assertEqual(raised.exception.position, 100)

    def test_evaluates_long_and_chain(self):
        source = " AND ".join(["a == 1"] * 5000)

        is_match = evaluate_source(source, {"a": 1})

        self.assertIs(is_match, True)

    def test_evaluates_long_not_chain(self):
        source = "NOT " * 5001 + "a == 1"

        is_match = evaluate_source(source, {"a": 1})

        self.assertIs(is_match, False)


if __name__ == "__main__":
    unittest.main()
