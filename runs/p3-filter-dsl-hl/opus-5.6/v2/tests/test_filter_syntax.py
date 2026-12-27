import unittest

from filter_dsl import (
    FilterError,
    FilterEvaluationError,
    FilterSyntaxError,
    compile_filter,
    evaluate_filter,
)


class FilterSyntaxTestCase(unittest.TestCase):
    def assert_syntax_error_offset(
        self, filter_expression: str, expected_offset: int
    ) -> None:
        with self.assertRaises(FilterSyntaxError) as raised:
            compile_filter(filter_expression)

        self.assertEqual(raised.exception.offset, expected_offset)


class FilterLexicalTests(FilterSyntaxTestCase):
    def test_keywords_are_case_insensitive(self) -> None:
        record = {"active": True, "deleted": False, "owner": None, "tags": ["a"], "age": 5}
        filter_expressions = (
            "active == TRUE",
            "deleted == False",
            "owner == Null",
            "age In [5]",
            "tags cOnTaInS 'a'",
            "nOt age == 6",
            "age == 5 aNd active == true",
            "age == 6 oR active == true",
        )

        for filter_expression in filter_expressions:
            with self.subTest(filter_expression=filter_expression):
                self.assertIs(evaluate_filter(filter_expression, record), True)

    def test_identifiers_allow_underscores_digits_and_keyword_prefixes(self) -> None:
        record = {"_order_2": 1, "android": 2}

        is_match = evaluate_filter("_order_2 == 1 AND android == 2", record)

        self.assertIs(is_match, True)

    def test_ascii_whitespace_is_ignored_between_tokens(self) -> None:
        is_match = evaluate_filter("\t age\r\n==\t5 \n", {"age": 5})

        self.assertIs(is_match, True)

    def test_whitespace_between_symbolic_tokens_is_optional(self) -> None:
        is_match = evaluate_filter("(age>=5)AND(age<6)", {"age": 5})

        self.assertIs(is_match, True)

    def test_string_literals_decode_quotes_and_escapes(self) -> None:
        string_literal_cases = (
            ('"plain"', "plain"),
            ("'plain'", "plain"),
            ("''", ""),
            ('"it\'s"', "it's"),
            (r'"back\\slash"', "back\\slash"),
            (r'"double\"quote"', 'double"quote'),
            (r"'single\'quote'", "single'quote"),
            (r'"new\nline"', "new\nline"),
            (r'"tab\tstop"', "tab\tstop"),
        )

        for string_literal, expected_text in string_literal_cases:
            with self.subTest(string_literal=string_literal):
                self.assertIs(
                    evaluate_filter(f"title == {string_literal}", {"title": expected_text}),
                    True,
                )

    def test_numeric_literals_are_parsed(self) -> None:
        numeric_literal_cases: tuple[tuple[str, int | float], ...] = (
            ("0", 0),
            ("42", 42),
            ("-7", -7),
            ("3.14", 3.14),
            ("-0.5", -0.5),
        )

        for numeric_literal, expected_number in numeric_literal_cases:
            with self.subTest(numeric_literal=numeric_literal):
                self.assertIs(
                    evaluate_filter(f"amount == {numeric_literal}", {"amount": expected_number}),
                    True,
                )

    def test_decimal_literal_has_float_precision(self) -> None:
        nearest_float_as_int = 2**53

        is_match = evaluate_filter(
            "amount == 9007199254740993.0", {"amount": nearest_float_as_int}
        )

        self.assertIs(is_match, True)

    def test_integer_literal_of_5000_digits_is_exact(self) -> None:
        huge_integer = 10**4999
        huge_integer_filter = compile_filter("amount == 1" + "0" * 4999)

        is_exact_match = huge_integer_filter.matches({"amount": huge_integer})
        is_neighbor_match = huge_integer_filter.matches({"amount": huge_integer + 1})

        self.assertIs(is_exact_match, True)
        self.assertIs(is_neighbor_match, False)


class FilterGrammarTests(unittest.TestCase):
    def test_not_binds_tighter_than_and(self) -> None:
        record = {"a": 0, "b": 0}

        is_match = evaluate_filter("NOT a == 1 AND b == 1", record)

        self.assertIs(is_match, False)

    def test_and_before_or_binds_tighter(self) -> None:
        record = {"a": 0, "b": 0, "c": 1}

        is_match = evaluate_filter("a == 1 AND b == 1 OR c == 1", record)

        self.assertIs(is_match, True)

    def test_and_after_or_binds_tighter(self) -> None:
        record = {"a": 1, "b": 0, "c": 0}

        is_match = evaluate_filter("a == 1 OR b == 1 AND c == 1", record)

        self.assertIs(is_match, True)

    def test_nested_parentheses_override_precedence(self) -> None:
        record = {"a": 1, "b": 0, "c": 0}

        is_match = evaluate_filter("NOT ((a == 1 OR b == 1) AND c == 1)", record)

        self.assertIs(is_match, True)

    def test_chained_not_applies_each_negation(self) -> None:
        record = {"a": 1}

        is_double_negation_match = evaluate_filter("NOT NOT a == 1", record)
        is_triple_negation_match = evaluate_filter("NOT NOT NOT a == 1", record)

        self.assertIs(is_double_negation_match, True)
        self.assertIs(is_triple_negation_match, False)

    def test_and_chain_evaluates_operands_from_the_left(self) -> None:
        record = {"a": 1, "name": "Ada"}

        is_match = evaluate_filter("a == 1 AND a == 2 AND name < 1", record)

        self.assertIs(is_match, False)
        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("a == 1 AND name < 1 AND a == 2", record)

    def test_or_chain_evaluates_operands_from_the_left(self) -> None:
        record = {"a": 1, "name": "Ada"}

        is_match = evaluate_filter("a == 2 OR a == 1 OR name < 1", record)

        self.assertIs(is_match, True)
        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("a == 2 OR name < 1 OR a == 1", record)

    def test_very_large_expressions_do_not_exhaust_call_depth(self) -> None:
        repeat_count = 100_000
        filter_expressions = {
            "parentheses": "(" * repeat_count + "a == 1" + ")" * repeat_count,
            "not_chain": "NOT " * repeat_count + "a == 1",
            "and_chain": " AND ".join(["a == 1"] * repeat_count),
        }

        for expression_shape, filter_expression in filter_expressions.items():
            with self.subTest(expression_shape=expression_shape):
                self.assertIs(evaluate_filter(filter_expression, {"a": 1}), True)


class FilterSyntaxErrorTests(FilterSyntaxTestCase):
    def test_syntax_error_is_a_filter_error_with_message(self) -> None:
        with self.assertRaises(FilterError) as raised:
            evaluate_filter("", {})

        syntax_error = raised.exception
        self.assertIsInstance(syntax_error, FilterSyntaxError)
        self.assertIsInstance(syntax_error.message, str)
        self.assertTrue(syntax_error.message)

    def test_lexical_errors_report_offset(self) -> None:
        lexical_error_cases = (
            ("unterminated string", 'x == "abc', 5),
            ("mismatched closing quote", "x == \"abc'", 5),
            ("string ending in backslash", 'x == "abc\\', 5),
            ("invalid escape", r'x == "a\qb"', 7),
            ("lone equals", "x = 1", 2),
            ("lone exclamation mark", "x ! 1", 2),
            ("lone minus", "x == -", 5),
            ("trailing dot", "x == 3.", 6),
            ("unexpected character", "x == 1 @", 7),
            ("non-ASCII letter", "\u00e9 == 1", 0),
            ("non-ASCII digit", "x == \u0663", 5),
            ("non-ASCII whitespace", "x\u00a0== 1", 1),
        )

        for error_name, filter_expression, expected_offset in lexical_error_cases:
            with self.subTest(error_name=error_name):
                self.assert_syntax_error_offset(filter_expression, expected_offset)

    def test_grammar_errors_report_offset(self) -> None:
        grammar_error_cases = (
            ("empty input", "", 0),
            ("whitespace-only input", " \t\n", 3),
            ("missing operator", "x", 1),
            ("missing literal", "x ==", 4),
            ("missing field path", "== 1", 0),
            ("missing right AND operand", "x == 1 AND", 10),
            ("missing left OR operand", "OR x == 1", 0),
            ("missing NOT operand", "NOT", 3),
            ("missing path segment", "user. == 1", 6),
            ("empty parentheses", "()", 1),
            ("field as right operand", "x == y", 5),
            ("list for scalar operator", "x == [1]", 5),
            ("list for contains", "x contains [1]", 11),
            ("scalar for in", "x in 1", 5),
            ("nested list", "x in [[1]]", 6),
            ("trailing comma", "x in [1,]", 8),
            ("missing comma", "x in [1 2]", 8),
            ("unclosed parenthesis", "(x == 1", 7),
            ("unclosed bracket", "x in [1", 7),
            ("trailing token", "x == 1 y", 7),
            ("unmatched closing parenthesis", "x == 1)", 6),
        )

        for error_name, filter_expression, expected_offset in grammar_error_cases:
            with self.subTest(error_name=error_name):
                self.assert_syntax_error_offset(filter_expression, expected_offset)

    def test_keywords_are_reserved_in_field_paths(self) -> None:
        for keyword in ("and", "or", "not", "in", "contains", "true", "false", "null"):
            with self.subTest(keyword=keyword):
                self.assert_syntax_error_offset(f"user.{keyword} == 1", 5)

    def test_leftmost_error_is_reported(self) -> None:
        self.assert_syntax_error_offset('x == == "unterminated', 5)


if __name__ == "__main__":
    unittest.main()
