import unittest
from types import MappingProxyType

from filter_dsl import (
    FilterError,
    FilterEvaluationError,
    FilterSyntaxError,
    compile_filter,
    evaluate,
)

DEEP_LEVELS = 10_000


class FilterTestCase(unittest.TestCase):
    def assert_results(self, cases):
        for expression, record, expected in cases:
            with self.subTest(expression=expression, record=record):
                self.assertIs(evaluate(expression, record), expected)

    def assert_syntax_errors(self, cases):
        for expression, offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as caught:
                    compile_filter(expression)

                self.assertIsInstance(caught.exception, FilterError)
                self.assertIsInstance(caught.exception.message, str)
                self.assertTrue(caught.exception.message)
                self.assertEqual(caught.exception.offset, offset)

    def assert_evaluation_errors(self, cases):
        for expression, record in cases:
            with self.subTest(expression=expression, record=record):
                compiled_filter = compile_filter(expression)

                with self.assertRaises(FilterEvaluationError) as caught:
                    compiled_filter.matches(record)

                self.assertIsInstance(caught.exception, FilterError)
                self.assertIsInstance(caught.exception.message, str)
                self.assertTrue(caught.exception.message)


class LexicalTests(FilterTestCase):
    def test_keywords_are_case_insensitive(self):
        record = {"x": 1, "tags": ["a"], "flag": True, "other": False, "empty": None}

        self.assert_results(
            [
                ("x == 1 aNd x == 1", record, True),
                ("x == 2 oR x == 1", record, True),
                ("nOt x == 1", record, False),
                ("x In [1]", record, True),
                ('tags CoNtAiNs "a"', record, True),
                ("flag == TrUe", record, True),
                ("other == FALSE", record, True),
                ("empty == NuLl", record, True),
            ]
        )

    def test_string_literals_and_escapes(self):
        cases = [
            ('"plain"', "plain"),
            ("'plain'", "plain"),
            ('""', ""),
            (r'"a\\b"', "a\\b"),
            (r'"a\"b"', 'a"b'),
            (r"'a\'b'", "a'b"),
            (r'"a\nb"', "a\nb"),
            (r'"a\tb"', "a\tb"),
            ('"it\'s"', "it's"),
        ]

        self.assert_results(
            [(f"x == {literal}", {"x": text}, True) for literal, text in cases]
        )

    def test_numeric_literals(self):
        big_integer = 2**53 + 1

        self.assert_results(
            [
                ("x == 0", {"x": 0}, True),
                ("x == 42", {"x": 42}, True),
                ("x == -7", {"x": -7}, True),
                ("x == 3.14", {"x": 3.14}, True),
                ("x == -0.5", {"x": -0.5}, True),
                (f"x == {big_integer}", {"x": big_integer}, True),
            ]
        )

    def test_ascii_whitespace_is_ignored(self):
        self.assert_results([(" \t\n\rx\t==\n1\r ", {"x": 1}, True)])

    def test_lexical_errors_report_offset(self):
        non_ascii_letter = chr(0xE9)
        non_ascii_digit = chr(0x661)

        self.assert_syntax_errors(
            [
                ('x == "abc', 9),
                ("x == 'abc\\'", 11),
                (r'x == "a\qb"', 7),
                ("x = 1", 2),
                ("x ! 1", 2),
                ("x == -", 5),
                ("x == - 1", 5),
                ("x == 3.", 6),
                ("x @ 1", 2),
                ("x\v== 1", 1),
                (f"{non_ascii_letter} == 1", 0),
                (f"x == {non_ascii_digit}", 5),
            ]
        )


class GrammarTests(FilterTestCase):
    def test_not_binds_tighter_than_and_which_binds_tighter_than_or(self):
        record = {"t": 1, "f": 0}

        self.assert_results(
            [
                ("t == 1 OR t == 1 AND f == 1", record, True),
                ("f == 1 AND t == 1 OR t == 1", record, True),
                ("NOT t == 1 AND f == 1", record, False),
                ("NOT f == 1 OR t == 1", record, True),
            ]
        )

    def test_parentheses_override_precedence(self):
        record = {"t": 1, "f": 0}

        self.assert_results(
            [
                ("(t == 1 OR t == 1) AND f == 1", record, False),
                ("NOT (t == 1 AND f == 1)", record, True),
                ("((t == 1 AND (f == 1 OR (t == 1))))", record, True),
            ]
        )

    def test_and_or_chains_group_from_the_left(self):
        record = {"t": 1, "text": "a"}

        self.assert_results(
            [
                ("t == 0 AND t == 1 AND text < 1", record, False),
                ("t == 1 OR t == 0 OR text < 1", record, True),
            ]
        )

    def test_chained_not(self):
        self.assert_results(
            [
                ("NOT NOT x == 1", {"x": 1}, True),
                ("NOT NOT NOT x == 1", {"x": 1}, False),
            ]
        )

    def test_dotted_field_path(self):
        record = {"user": {"profile_2": {"_age": 30}}}

        self.assert_results([("user.profile_2._age == 30", record, True)])

    def test_in_lists(self):
        self.assert_results(
            [
                ("x in []", {"x": 1}, False),
                ('x in [2, "a", true, null, 1.5]', {"x": "a"}, True),
                ("x in [2, 3]", {"x": 1}, False),
            ]
        )

    def test_syntax_errors_report_offset(self):
        self.assert_syntax_errors(
            [
                ("", 0),
                ("   ", 3),
                ("x", 1),
                ("x ==", 4),
                ("== 1", 0),
                ("x 1", 2),
                ("NOT", 3),
                ("x == 1 AND", 10),
                ("x == 1 OR OR x == 1", 10),
                ("()", 1),
                ("x == y", 5),
                ("x. == 1", 3),
                ("and == 1", 0),
                ("a.true == 1", 2),
                ("x == [1]", 5),
                ("x in 1", 5),
                ("x contains [1]", 11),
                ("x in [[1]]", 6),
                ("x in [1,]", 8),
                ("x in [1 2]", 8),
                ("x in [1", 7),
                ("(x == 1", 7),
                ("x == 1)", 6),
                ("x == 1 y", 7),
            ]
        )


class FieldResolutionTests(FilterTestCase):
    def test_nested_lookup_accepts_any_mapping(self):
        record = MappingProxyType({"a": MappingProxyType({"b": 1})})

        self.assert_results([("a.b == 1", record, True)])

    def test_unresolvable_path_is_missing(self):
        self.assert_results(
            [
                ("a.b != null", {}, True),
                ("a.b != null", {"a": {}}, True),
                ("a.b != null", {"a": None}, True),
                ("a.b != null", {"a": "b"}, True),
                ("a.b != null", {"a": ["b"]}, True),
            ]
        )

    def test_missing_differs_from_present_null(self):
        self.assert_results(
            [
                ("x == null", {}, False),
                ("x != null", {}, True),
                ("x == 1", {}, False),
                ("x != 1", {}, True),
                ("x == null", {"x": None}, True),
                ("x != null", {"x": None}, False),
                ("x in [null]", {}, False),
                ("x in [null]", {"x": None}, True),
            ]
        )


class EqualityTests(FilterTestCase):
    def test_booleans_never_equal_numbers(self):
        self.assert_results(
            [
                ("x == 1", {"x": True}, False),
                ("x == 0", {"x": False}, False),
                ("x == 1.0", {"x": True}, False),
                ("x == true", {"x": 1}, False),
                ("x == false", {"x": 0.0}, False),
                ("x != 1", {"x": True}, True),
                ("x == true", {"x": True}, True),
            ]
        )

    def test_int_and_float_compare_numerically(self):
        self.assert_results(
            [
                ("x == 1.0", {"x": 1}, True),
                ("x == 1", {"x": 1.0}, True),
                ("x != 1.0", {"x": 1}, False),
            ]
        )

    def test_in_uses_strict_equality(self):
        self.assert_results(
            [
                ("x in [1, 0]", {"x": True}, False),
                ("x in [true, false]", {"x": 1}, False),
                ("x in [1.0]", {"x": 1}, True),
            ]
        )


class OrderingTests(FilterTestCase):
    def test_numeric_and_string_ordering(self):
        self.assert_results(
            [
                ("x < 2", {"x": 1}, True),
                ("x < 1", {"x": 1}, False),
                ("x <= 1", {"x": 1}, True),
                ("x > 0.5", {"x": 1}, True),
                ("x >= 1", {"x": 0.5}, False),
                ('x < "b"', {"x": "a"}, True),
                ('x >= "b"', {"x": "a"}, False),
            ]
        )

    def test_missing_field_is_false(self):
        self.assert_results(
            [(f"x {operator} 1", {}, False) for operator in ("<", "<=", ">", ">=")]
        )

    def test_invalid_operand_types_raise(self):
        self.assert_evaluation_errors(
            [
                ("x < 1", {"x": None}),
                ("x < 1", {"x": True}),
                ("x > true", {"x": 1}),
                ("x >= null", {"x": 1}),
                ("x <= 1", {"x": "1"}),
                ('x < "1"', {"x": 1}),
                ("x < 1", {"x": [0]}),
                ("x < 1", {"x": {}}),
            ]
        )


class ContainsTests(FilterTestCase):
    def test_substring_of_string(self):
        self.assert_results(
            [
                ('x contains "ell"', {"x": "hello"}, True),
                ('x contains "z"', {"x": "hello"}, False),
            ]
        )

    def test_element_of_list_or_tuple_uses_strict_equality(self):
        self.assert_results(
            [
                ("x contains 2", {"x": [1, 2]}, True),
                ('x contains "a"', {"x": ("a",)}, True),
                ('x contains "a"', {"x": ["abc"]}, False),
                ("x contains null", {"x": [None]}, True),
                ("x contains 1", {"x": [True]}, False),
                ("x contains false", {"x": (0,)}, False),
                ("x contains 1.0", {"x": [1]}, True),
            ]
        )

    def test_missing_field_is_false(self):
        self.assert_results([('x contains "a"', {}, False)])

    def test_invalid_operand_types_raise(self):
        self.assert_evaluation_errors(
            [
                ("x contains 1", {"x": "1"}),
                ("x contains null", {"x": "null"}),
                ("x contains 1", {"x": 1}),
                ("x contains true", {"x": True}),
                ("x contains null", {"x": None}),
                ('x contains "a"', {"x": {"a": 1}}),
            ]
        )


class ShortCircuitTests(FilterTestCase):
    def test_unevaluated_right_operand_cannot_raise(self):
        self.assert_results(
            [
                ("t == 0 AND text < 1", {"t": 1, "text": "a"}, False),
                ("t == 1 OR text < 1", {"t": 1, "text": "a"}, True),
                ("t == 0 AND (t == 1 OR text < 1)", {"t": 1, "text": "a"}, False),
            ]
        )

    def test_evaluated_operands_propagate_errors(self):
        record = {"t": 1, "text": "a"}

        self.assert_evaluation_errors(
            [
                ("t == 1 AND text < 1", record),
                ("t == 0 OR text < 1", record),
                ("text < 1 OR t == 1", record),
                ("NOT text < 1", record),
            ]
        )


class CompiledFilterTests(unittest.TestCase):
    def test_compiled_filter_is_reusable(self):
        compiled_filter = compile_filter("x > 1")

        results = [compiled_filter.matches({"x": number}) for number in (2, 1, 3)]

        self.assertEqual(results, [True, False, True])

    def test_filter_returns_matching_records_in_order_as_list(self):
        compiled_filter = compile_filter("x > 1")
        records = [{"x": 3}, {"x": 1}, {}, {"x": 2}]

        matched_records = compiled_filter.filter(record for record in records)

        self.assertIsInstance(matched_records, list)
        self.assertEqual(matched_records, [{"x": 3}, {"x": 2}])


class DeepExpressionTests(unittest.TestCase):
    def test_deeply_nested_parentheses(self):
        expression = "(" * DEEP_LEVELS + "x == 1" + ")" * DEEP_LEVELS

        self.assertTrue(evaluate(expression, {"x": 1}))

    def test_long_not_chain(self):
        expression = "NOT " * DEEP_LEVELS + "x == 1"

        self.assertTrue(evaluate(expression, {"x": 1}))

    def test_long_and_chain(self):
        expression = " AND ".join(["x == 1"] * DEEP_LEVELS)

        self.assertTrue(evaluate(expression, {"x": 1}))

    def test_long_or_chain(self):
        expression = " OR ".join(["x == 0"] * DEEP_LEVELS + ["x == 1"])

        self.assertTrue(evaluate(expression, {"x": 1}))


if __name__ == "__main__":
    unittest.main()
