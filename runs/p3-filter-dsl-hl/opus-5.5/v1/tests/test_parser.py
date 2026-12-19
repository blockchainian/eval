"""Tests for the filter DSL parser: AST shape, precedence and syntax error positions."""

import unittest

from filter_dsl import And, Comparison, FilterSyntaxError, Not, Operator, Or, parse


def eq(name: str, value: object) -> Comparison:
    return Comparison((name,), Operator.EQ, value)


A = eq("a", 1)
B = eq("b", 2)
C = eq("c", 3)
D = eq("d", 4)


class SyntaxErrorAssertions(unittest.TestCase):
    def assert_syntax_error(self, source: str, position: int) -> FilterSyntaxError:
        with self.assertRaises(FilterSyntaxError) as context:
            parse(source)

        error = context.exception
        self.assertEqual(error.position, position, f"source={source!r} message={error.message!r}")
        self.assertIsInstance(error.message, str)
        self.assertTrue(error.message)
        return error


class TestComparison(unittest.TestCase):
    def test_single_identifier_path(self) -> None:
        self.assertEqual(parse("age == 30"), Comparison(("age",), Operator.EQ, 30))

    def test_dotted_path(self) -> None:
        self.assertEqual(
            parse("user.profile.age >= 18"),
            Comparison(("user", "profile", "age"), Operator.GE, 18),
        )

    def test_dotted_path_allows_whitespace_around_dots(self) -> None:
        self.assertEqual(
            parse("user . profile .age == 1"),
            Comparison(("user", "profile", "age"), Operator.EQ, 1),
        )

    def test_identifier_with_underscores_and_digits(self) -> None:
        self.assertEqual(parse("_a1.b_2 == 1"), Comparison(("_a1", "b_2"), Operator.EQ, 1))

    def test_identifier_containing_keyword_prefix(self) -> None:
        self.assertEqual(parse("android == 1"), eq("android", 1))
        self.assertEqual(parse("order.nothing == 1"), Comparison(("order", "nothing"), Operator.EQ, 1))

    def test_every_scalar_operator(self) -> None:
        cases = {
            "==": Operator.EQ,
            "!=": Operator.NE,
            "<": Operator.LT,
            "<=": Operator.LE,
            ">": Operator.GT,
            ">=": Operator.GE,
            "contains": Operator.CONTAINS,
        }
        for text, operator in cases.items():
            with self.subTest(operator=text):
                self.assertEqual(parse(f"x {text} 1"), Comparison(("x",), operator, 1))

    def test_operators_without_whitespace(self) -> None:
        self.assertEqual(parse("x<=1"), Comparison(("x",), Operator.LE, 1))
        self.assertEqual(parse("x!=1"), Comparison(("x",), Operator.NE, 1))

    def test_contains_and_in_are_case_insensitive(self) -> None:
        self.assertEqual(parse("tags CONTAINS 'a'"), Comparison(("tags",), Operator.CONTAINS, "a"))
        self.assertEqual(parse("tags Contains 'a'"), Comparison(("tags",), Operator.CONTAINS, "a"))
        self.assertEqual(parse("x IN [1]"), Comparison(("x",), Operator.IN, (1,)))


class TestScalarOperands(unittest.TestCase):
    def assert_operand(self, literal: str, expected: object) -> None:
        node = parse(f"x == {literal}")

        self.assertIsInstance(node, Comparison)
        self.assertEqual(node.operand, expected)
        self.assertIs(type(node.operand), type(expected))

    def test_double_quoted_string(self) -> None:
        self.assert_operand('"hello"', "hello")

    def test_single_quoted_string(self) -> None:
        self.assert_operand("'hello'", "hello")

    def test_empty_string(self) -> None:
        self.assert_operand('""', "")

    def test_string_with_escapes(self) -> None:
        self.assert_operand(r"'a\tb\nc\\d\'e\"f'", "a\tb\nc\\d'e\"f")

    def test_integers(self) -> None:
        self.assert_operand("0", 0)
        self.assert_operand("42", 42)
        self.assert_operand("-7", -7)

    def test_floats(self) -> None:
        self.assert_operand("3.14", 3.14)
        self.assert_operand("-0.5", -0.5)

    def test_booleans(self) -> None:
        self.assert_operand("true", True)
        self.assert_operand("FALSE", False)

    def test_null(self) -> None:
        self.assertIsNone(parse("x == null").operand)
        self.assertIsNone(parse("x != NULL").operand)

    def test_keyword_literals_with_ordering_and_contains(self) -> None:
        self.assertEqual(parse("x < 'b'"), Comparison(("x",), Operator.LT, "b"))
        self.assertEqual(parse("x contains null"), Comparison(("x",), Operator.CONTAINS, None))


class TestInList(unittest.TestCase):
    def test_empty_list(self) -> None:
        self.assertEqual(parse("x in []"), Comparison(("x",), Operator.IN, ()))

    def test_empty_list_with_whitespace(self) -> None:
        self.assertEqual(parse("x in [ \t ]"), Comparison(("x",), Operator.IN, ()))

    def test_single_element(self) -> None:
        self.assertEqual(parse("x in [1]"), Comparison(("x",), Operator.IN, (1,)))

    def test_mixed_scalar_elements(self) -> None:
        node = parse("x in [1, -2.5, 'a', \"b\", true, false, null]")

        self.assertEqual(node, Comparison(("x",), Operator.IN, (1, -2.5, "a", "b", True, False, None)))
        self.assertIsInstance(node.operand, tuple)

    def test_dotted_path_with_in(self) -> None:
        self.assertEqual(
            parse("user.role in ['admin', 'owner']"),
            Comparison(("user", "role"), Operator.IN, ("admin", "owner")),
        )


class TestPrecedence(unittest.TestCase):
    def test_and_binds_tighter_than_or_on_right(self) -> None:
        self.assertEqual(parse("a == 1 OR b == 2 AND c == 3"), Or(A, And(B, C)))

    def test_and_binds_tighter_than_or_on_left(self) -> None:
        self.assertEqual(parse("a == 1 AND b == 2 OR c == 3"), Or(And(A, B), C))

    def test_not_binds_tighter_than_and(self) -> None:
        self.assertEqual(parse("NOT a == 1 AND b == 2"), And(Not(A), B))

    def test_not_binds_tighter_than_or(self) -> None:
        self.assertEqual(parse("NOT a == 1 OR b == 2"), Or(Not(A), B))

    def test_not_on_right_operand(self) -> None:
        self.assertEqual(parse("a == 1 AND NOT b == 2"), And(A, Not(B)))

    def test_mixed_precedence(self) -> None:
        self.assertEqual(
            parse("a == 1 OR NOT b == 2 AND c == 3 OR d == 4"),
            Or(Or(A, And(Not(B), C)), D),
        )

    def test_keywords_are_case_insensitive(self) -> None:
        self.assertEqual(parse("not a == 1 and b == 2 or c == 3"), Or(And(Not(A), B), C))
        self.assertEqual(parse("Not a == 1 aNd b == 2 Or c == 3"), Or(And(Not(A), B), C))


class TestAssociativity(unittest.TestCase):
    def test_and_is_left_associative(self) -> None:
        self.assertEqual(parse("a == 1 AND b == 2 AND c == 3"), And(And(A, B), C))

    def test_or_is_left_associative(self) -> None:
        self.assertEqual(parse("a == 1 OR b == 2 OR c == 3"), Or(Or(A, B), C))

    def test_long_and_chain(self) -> None:
        self.assertEqual(
            parse("a == 1 AND b == 2 AND c == 3 AND d == 4"),
            And(And(And(A, B), C), D),
        )


class TestParentheses(unittest.TestCase):
    def test_parentheses_override_precedence(self) -> None:
        self.assertEqual(parse("(a == 1 OR b == 2) AND c == 3"), And(Or(A, B), C))

    def test_parentheses_override_left_associativity(self) -> None:
        self.assertEqual(parse("a == 1 AND (b == 2 AND c == 3)"), And(A, And(B, C)))
        self.assertEqual(parse("a == 1 OR (b == 2 OR c == 3)"), Or(A, Or(B, C)))

    def test_not_applies_to_parenthesized_group(self) -> None:
        self.assertEqual(parse("NOT (a == 1 OR b == 2)"), Not(Or(A, B)))

    def test_nested_parentheses(self) -> None:
        self.assertEqual(
            parse("((a == 1 OR (b == 2 AND c == 3)) AND d == 4)"),
            And(Or(A, And(B, C)), D),
        )

    def test_redundant_parentheses_are_transparent(self) -> None:
        self.assertEqual(parse("(((a == 1)))"), A)

    def test_parentheses_without_whitespace(self) -> None:
        self.assertEqual(parse("(a==1)AND(b==2)"), And(A, B))


class TestNotChain(unittest.TestCase):
    def test_double_not(self) -> None:
        self.assertEqual(parse("NOT NOT x == 1"), Not(Not(eq("x", 1))))

    def test_triple_not(self) -> None:
        self.assertEqual(parse("NOT NOT NOT x == 1"), Not(Not(Not(eq("x", 1)))))

    def test_double_not_in_and(self) -> None:
        self.assertEqual(parse("NOT NOT a == 1 AND b == 2"), And(Not(Not(A)), B))

    def test_not_around_parenthesized_not(self) -> None:
        self.assertEqual(parse("NOT (NOT a == 1)"), Not(Not(A)))


class TestAstImmutability(unittest.TestCase):
    def test_nodes_are_frozen(self) -> None:
        node = parse("a == 1 AND b == 2")

        with self.assertRaises(AttributeError):
            node.left = B  # type: ignore[misc]

    def test_equal_sources_produce_equal_and_hashable_trees(self) -> None:
        first = parse("a == 1 OR x in [1, 'a']")
        second = parse("a==1 or x IN [1,'a']")

        self.assertEqual(first, second)
        self.assertEqual(hash(first), hash(second))


class TestEmptyInputErrors(SyntaxErrorAssertions):
    def test_empty_string(self) -> None:
        self.assert_syntax_error("", 0)

    def test_whitespace_only(self) -> None:
        self.assert_syntax_error("   ", 3)
        self.assert_syntax_error(" \t\n\r ", 5)

    def test_empty_parentheses(self) -> None:
        self.assert_syntax_error("()", 1)


class TestMissingOperandErrors(SyntaxErrorAssertions):
    def test_trailing_and(self) -> None:
        self.assert_syntax_error("x == 1 AND", 10)

    def test_trailing_or_with_whitespace(self) -> None:
        self.assert_syntax_error("x == 1 OR  ", 11)

    def test_trailing_not(self) -> None:
        self.assert_syntax_error("NOT", 3)
        self.assert_syntax_error("x == 1 AND NOT", 14)

    def test_leading_and(self) -> None:
        self.assert_syntax_error("AND x == 1", 0)

    def test_leading_or(self) -> None:
        self.assert_syntax_error("OR x == 1", 0)

    def test_double_and(self) -> None:
        self.assert_syntax_error("a == 1 AND AND b == 2", 11)

    def test_operator_followed_by_close_paren(self) -> None:
        self.assert_syntax_error("(a == 1 OR )", 11)

    def test_missing_value_at_end(self) -> None:
        self.assert_syntax_error("x ==", 4)
        self.assert_syntax_error("x == ", 5)

    def test_missing_value_before_and(self) -> None:
        self.assert_syntax_error("x == AND y == 1", 5)

    def test_missing_list_at_end(self) -> None:
        self.assert_syntax_error("x in", 4)

    def test_missing_field(self) -> None:
        self.assert_syntax_error("== 1", 0)


class TestMissingOperatorErrors(SyntaxErrorAssertions):
    def test_path_only(self) -> None:
        self.assert_syntax_error("x", 1)

    def test_dotted_path_only(self) -> None:
        self.assert_syntax_error("user.age", 8)

    def test_value_instead_of_operator(self) -> None:
        self.assert_syntax_error("x 1", 2)

    def test_identifier_instead_of_operator(self) -> None:
        self.assert_syntax_error("x y == 1", 2)

    def test_logical_keyword_instead_of_operator(self) -> None:
        self.assert_syntax_error("x AND y == 1", 2)

    def test_trailing_dot_in_path(self) -> None:
        self.assert_syntax_error("user. == 1", 6)
        self.assert_syntax_error("user.", 5)


class TestOperandKindErrors(SyntaxErrorAssertions):
    def test_list_after_scalar_operator(self) -> None:
        self.assert_syntax_error("x == [1]", 5)

    def test_list_after_contains(self) -> None:
        self.assert_syntax_error("x contains [1]", 11)

    def test_scalar_after_in(self) -> None:
        self.assert_syntax_error("x in 1", 5)

    def test_string_after_in(self) -> None:
        self.assert_syntax_error("x in 'a'", 5)

    def test_identifier_as_value(self) -> None:
        self.assert_syntax_error("x == y", 5)

    def test_nested_list_element(self) -> None:
        self.assert_syntax_error("x in [[1]]", 6)

    def test_identifier_list_element(self) -> None:
        self.assert_syntax_error("x in [a]", 6)


class TestListErrors(SyntaxErrorAssertions):
    def test_trailing_comma(self) -> None:
        self.assert_syntax_error("x in [1,]", 8)

    def test_trailing_comma_with_whitespace(self) -> None:
        self.assert_syntax_error("x in [1, 2, ]", 12)

    def test_leading_comma(self) -> None:
        self.assert_syntax_error("x in [,1]", 6)

    def test_double_comma(self) -> None:
        self.assert_syntax_error("x in [1,,2]", 8)

    def test_missing_comma(self) -> None:
        self.assert_syntax_error("x in [1 2]", 8)


class TestUnclosedErrors(SyntaxErrorAssertions):
    def test_unclosed_parenthesis(self) -> None:
        source = "(a == 1"
        self.assert_syntax_error(source, len(source))

    def test_unclosed_nested_parenthesis(self) -> None:
        source = "((a == 1) AND b == 2"
        self.assert_syntax_error(source, len(source))

    def test_unclosed_parenthesis_with_trailing_whitespace(self) -> None:
        source = "(a == 1   "
        self.assert_syntax_error(source, len(source))

    def test_unclosed_bracket(self) -> None:
        source = "x in [1, 2"
        self.assert_syntax_error(source, len(source))

    def test_unclosed_empty_bracket(self) -> None:
        source = "x in ["
        self.assert_syntax_error(source, len(source))

    def test_unclosed_bracket_after_comma(self) -> None:
        source = "x in [1,"
        self.assert_syntax_error(source, len(source))


class TestTrailingTokenErrors(SyntaxErrorAssertions):
    def test_extra_close_parenthesis(self) -> None:
        self.assert_syntax_error("a == 1)", 6)

    def test_second_comparison_without_connective(self) -> None:
        self.assert_syntax_error("a == 1 b == 2", 7)

    def test_extra_value(self) -> None:
        self.assert_syntax_error("a == 1 2", 7)

    def test_extra_close_bracket(self) -> None:
        self.assert_syntax_error("x in [1]]", 8)

    def test_trailing_not(self) -> None:
        self.assert_syntax_error("a == 1 NOT", 7)

    def test_token_after_parenthesized_group(self) -> None:
        self.assert_syntax_error("(a == 1) (b == 2)", 9)


class TestKeywordAsFieldErrors(SyntaxErrorAssertions):
    def test_logical_keyword_as_field(self) -> None:
        self.assert_syntax_error("and == 1", 0)
        self.assert_syntax_error("OR == 1", 0)

    def test_literal_keyword_as_field(self) -> None:
        self.assert_syntax_error("true == 1", 0)
        self.assert_syntax_error("null == 1", 0)

    def test_keyword_as_path_segment(self) -> None:
        self.assert_syntax_error("a.in == 1", 2)
        self.assert_syntax_error("user.Contains == 1", 5)
        self.assert_syntax_error("a.b.FALSE == 1", 4)

    def test_keyword_field_after_connective(self) -> None:
        self.assert_syntax_error("a == 1 AND in == 2", 11)


if __name__ == "__main__":
    unittest.main()
