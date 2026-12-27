import unittest
from collections.abc import Iterator, Mapping
from types import MappingProxyType

from filter_dsl import (
    CompiledFilter,
    FilterError,
    FilterEvaluationError,
    FilterSyntaxError,
    compile_filter,
    evaluate,
)


class FilterTestCase(unittest.TestCase):
    def assert_results(self, cases: list[tuple[str, Mapping[str, object], bool]]) -> None:
        for expression, record, expected in cases:
            with self.subTest(expression=expression, record=record):
                result = evaluate(expression, record)

                self.assertIs(result, expected)

    def assert_syntax_errors(self, cases: list[tuple[str, int]]) -> None:
        for expression, offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as context:
                    compile_filter(expression)

                self.assertEqual(context.exception.offset, offset)
                self.assertIsInstance(context.exception.message, str)
                self.assertTrue(context.exception.message)

    def assert_evaluation_errors(self, cases: list[tuple[str, object]]) -> None:
        for expression, field_value in cases:
            with self.subTest(expression=expression, field_value=field_value):
                compiled_filter = compile_filter(expression)

                with self.assertRaises(FilterEvaluationError) as context:
                    compiled_filter.matches({"x": field_value})

                self.assertIsInstance(context.exception.message, str)
                self.assertTrue(context.exception.message)


class LexicalSyntaxTests(FilterTestCase):
    def test_keywords_are_case_insensitive(self) -> None:
        record = {"x": 1, "tags": ["a"], "on": True, "off": False, "gone": None}

        self.assert_results(
            [
                ("x == 1 aNd x == 1", record, True),
                ("x == 2 oR x == 1", record, True),
                ("nOt x == 2", record, True),
                ("x iN [1]", record, True),
                ('tags CoNtAiNs "a"', record, True),
                ("on == TrUe", record, True),
                ("off == FALSE", record, True),
                ("gone == NuLl", record, True),
            ]
        )

    def test_ascii_whitespace_is_ignored(self) -> None:
        self.assert_results([(" \t\r\nx\n==\r1\t ", {"x": 1}, True)])

    def test_identifiers_allow_underscores_and_digits(self) -> None:
        self.assert_results([("_a1.B_2 == 1", {"_a1": {"B_2": 1}}, True)])

    def test_string_literals_and_escapes(self) -> None:
        self.assert_results(
            [
                ('x == "plain"', {"x": "plain"}, True),
                ("x == 'plain'", {"x": "plain"}, True),
                (r'x == "a\\b"', {"x": "a\\b"}, True),
                (r'x == "a\"b"', {"x": 'a"b'}, True),
                (r"x == 'a\'b'", {"x": "a'b"}, True),
                (r'x == "a\nb"', {"x": "a\nb"}, True),
                (r'x == "a\tb"', {"x": "a\tb"}, True),
                ("x == 'say \"hi\"'", {"x": 'say "hi"'}, True),
            ]
        )

    def test_numeric_literals_keep_sign_and_value(self) -> None:
        self.assert_results(
            [
                ("x == 0", {"x": 0}, True),
                ("x == 42", {"x": 42}, True),
                ("x == -7", {"x": -7}, True),
                ("x == 3.14", {"x": 3.14}, True),
                ("x == -0.5", {"x": -0.5}, True),
            ]
        )

    def test_integer_literals_keep_full_precision(self) -> None:
        self.assert_results([("x == 9007199254740993", {"x": 9007199254740993}, True)])

    def test_unterminated_string_reports_input_length(self) -> None:
        self.assert_syntax_errors(
            [
                ('x == "abc', 9),
                ("x == 'abc", 9),
                ('x == "abc\\', 10),
                ('x == "abc\\"', 11),
            ]
        )

    def test_invalid_escape_reports_backslash_offset(self) -> None:
        self.assert_syntax_errors([(r'x == "a\qb"', 7)])

    def test_lone_operator_characters_report_their_offset(self) -> None:
        self.assert_syntax_errors(
            [
                ("x = 1", 2),
                ("x ! 1", 2),
                ("x == -", 5),
                ("x == - 1", 5),
            ]
        )

    def test_trailing_dot_reports_dot_offset(self) -> None:
        self.assert_syntax_errors([("x == 3.", 6), ("x == -3. OR x == 1", 7)])

    def test_unexpected_character_reports_its_offset(self) -> None:
        self.assert_syntax_errors([("x == @", 5), ("x == 1 & y == 2", 7), ("x\f== 1", 1)])


class GrammarTests(FilterTestCase):
    def test_not_binds_tighter_than_and(self) -> None:
        self.assert_results([("NOT x == 1 AND x == 2", {"x": 1}, False)])

    def test_and_binds_tighter_than_or(self) -> None:
        self.assert_results(
            [
                ("x == 1 OR x == 2 AND x == 3", {"x": 1}, True),
                ("x == 2 AND x == 3 OR x == 1", {"x": 1}, True),
            ]
        )

    def test_and_or_chains_evaluate_left_to_right(self) -> None:
        record = {"x": 1, "s": "text"}

        self.assert_results(
            [
                ("x == 2 AND x == 1 AND s > 0", record, False),
                ("x == 2 OR x == 1 OR s > 0", record, True),
            ]
        )

    def test_nested_parentheses_override_precedence(self) -> None:
        self.assert_results([("((x == 1 OR x == 2) AND ((x == 3)))", {"x": 1}, False)])

    def test_chained_not(self) -> None:
        self.assert_results(
            [
                ("NOT NOT x == 1", {"x": 1}, True),
                ("NOT NOT NOT x == 1", {"x": 1}, False),
            ]
        )

    def test_empty_and_non_empty_in_lists(self) -> None:
        self.assert_results(
            [
                ("x in []", {"x": 1}, False),
                ('x in [2, "a", null, true, 1]', {"x": 1}, True),
            ]
        )

    def test_empty_input_is_rejected_at_end(self) -> None:
        self.assert_syntax_errors([("", 0), (" \t\n", 3)])

    def test_missing_operands(self) -> None:
        self.assert_syntax_errors(
            [
                ("x", 1),
                ("x ==", 4),
                ("x == 1 AND", 10),
                ("x == 1 OR  ", 11),
                ("NOT", 3),
                ("AND x == 1", 0),
                ("== 1", 0),
                ("()", 1),
                ("x 1", 2),
            ]
        )

    def test_wrong_operand_kinds(self) -> None:
        self.assert_syntax_errors(
            [
                ("x == [1]", 5),
                ("x contains [1]", 11),
                ("x in 1", 5),
                ("x in [[1]]", 6),
                ("x == y", 5),
            ]
        )

    def test_malformed_lists(self) -> None:
        self.assert_syntax_errors([("x in [1,]", 8), ("x in [,1]", 6), ("x in [1 2]", 8)])

    def test_unclosed_parentheses_and_brackets(self) -> None:
        self.assert_syntax_errors([("(x == 1", 7), ("x in [1", 7), ("x in [", 6)])

    def test_trailing_tokens(self) -> None:
        self.assert_syntax_errors([("x == 1)", 6), ("x == 1 y", 7), ("x == 1 NOT", 7)])

    def test_keywords_and_malformed_paths_are_rejected(self) -> None:
        self.assert_syntax_errors(
            [
                ("true == 1", 0),
                ("In == 1", 0),
                ("a.and == 1", 2),
                ("a. == 1", 3),
                (".a == 1", 0),
            ]
        )

    def test_syntax_error_shares_base_error(self) -> None:
        with self.assertRaises(FilterError):
            evaluate("", {})


class FieldResolutionTests(FilterTestCase):
    def test_dotted_path_traverses_any_mapping(self) -> None:
        record = MappingProxyType({"user": MappingProxyType({"profile": {"age": 30}})})

        self.assert_results([("user.profile.age == 30", record, True)])

    def test_non_mapping_intermediate_is_missing(self) -> None:
        self.assert_results(
            [
                ("a.b == null", {"a": 1}, False),
                ("a.b == null", {"a": None}, False),
                ("a.b == null", {"a": [{"b": None}]}, False),
                ('a.b == "b"', {"a": "b"}, False),
            ]
        )

    def test_missing_field_differs_from_null(self) -> None:
        self.assert_results(
            [
                ("x == null", {}, False),
                ("x != null", {}, True),
                ("x == 1", {}, False),
                ("x != 1", {}, True),
                ("x == null", {"x": None}, True),
                ("x != null", {"x": None}, False),
            ]
        )

    def test_missing_field_is_false_for_other_operators(self) -> None:
        self.assert_results(
            [
                ("x < 1", {}, False),
                ("x <= null", {}, False),
                ("x > true", {}, False),
                ('x >= "a"', {}, False),
                ("x in [null]", {}, False),
                ("x contains 1", {}, False),
            ]
        )


class EqualityAndMembershipTests(FilterTestCase):
    def test_booleans_never_equal_numbers(self) -> None:
        self.assert_results(
            [
                ("x == 1", {"x": True}, False),
                ("x != 1", {"x": True}, True),
                ("x == 1.0", {"x": True}, False),
                ("x != 0", {"x": False}, True),
                ("x == true", {"x": 1}, False),
                ("x == false", {"x": 0.0}, False),
            ]
        )

    def test_int_and_float_compare_numerically(self) -> None:
        self.assert_results(
            [
                ("x == 1.0", {"x": 1}, True),
                ("x == 1", {"x": 1.0}, True),
                ("x != 1.0", {"x": 1}, False),
            ]
        )

    def test_different_types_are_unequal(self) -> None:
        self.assert_results(
            [
                ('x == "1"', {"x": 1}, False),
                ("x == null", {"x": 0}, False),
                ("x == 1", {"x": [1]}, False),
            ]
        )

    def test_in_uses_strict_equality(self) -> None:
        self.assert_results(
            [
                ("x in [1]", {"x": True}, False),
                ("x in [false]", {"x": 0}, False),
                ("x in [1.0]", {"x": 1}, True),
                ("x in [null]", {"x": None}, True),
            ]
        )


class OrderingTests(FilterTestCase):
    def test_numeric_ordering(self) -> None:
        self.assert_results(
            [
                ("x < 2.5", {"x": 2}, True),
                ("x <= 2", {"x": 2}, True),
                ("x > 2", {"x": 2}, False),
                ("x >= -1", {"x": -0.5}, True),
            ]
        )

    def test_string_ordering(self) -> None:
        self.assert_results(
            [
                ('x < "b"', {"x": "a"}, True),
                ('x <= "a"', {"x": "a"}, True),
                ('x > "10"', {"x": "9"}, True),
                ('x >= "b"', {"x": "a"}, False),
            ]
        )

    def test_invalid_ordering_types_raise(self) -> None:
        self.assert_evaluation_errors(
            [
                ("x < 1", None),
                ("x < null", 1),
                ("x <= 1", True),
                ("x > true", 1),
                ("x >= false", True),
                ("x < 1", "1"),
                ('x < "1"', 1),
                ("x < 1", [1]),
                ("x < 1", {"y": 1}),
            ]
        )


class ContainmentTests(FilterTestCase):
    def test_substring_match(self) -> None:
        self.assert_results(
            [
                ('x contains "ell"', {"x": "hello"}, True),
                ('x contains "ELL"', {"x": "hello"}, False),
            ]
        )

    def test_list_and_tuple_elements_use_strict_equality(self) -> None:
        self.assert_results(
            [
                ('x contains "a"', {"x": ["a", "b"]}, True),
                ("x contains 2", {"x": (1, 2)}, True),
                ("x contains 1.0", {"x": [1]}, True),
                ("x contains 1", {"x": [True]}, False),
                ("x contains false", {"x": (0,)}, False),
                ("x contains null", {"x": [None]}, True),
                ('x contains "a"', {"x": ["abc"]}, False),
            ]
        )

    def test_non_string_literal_on_string_raises(self) -> None:
        self.assert_evaluation_errors(
            [
                ("x contains 1", "1"),
                ("x contains true", "true"),
                ("x contains null", "null"),
            ]
        )

    def test_unsupported_field_types_raise(self) -> None:
        self.assert_evaluation_errors(
            [
                ('x contains "a"', 1),
                ('x contains "a"', True),
                ('x contains "a"', None),
                ('x contains "a"', {"a": 1}),
            ]
        )


class ShortCircuitTests(FilterTestCase):
    def test_and_skips_right_side_after_false(self) -> None:
        self.assert_results([("x == 2 AND (x contains 1)", {"x": 1}, False)])

    def test_or_skips_right_side_after_true(self) -> None:
        self.assert_results([("x == 1 OR (x contains 1)", {"x": 1}, True)])

    def test_evaluated_right_side_still_raises(self) -> None:
        self.assert_evaluation_errors(
            [
                ("x == 1 AND x contains 1", 1),
                ("x == 2 OR x contains 1", 1),
            ]
        )

    def test_evaluation_error_shares_base_error(self) -> None:
        with self.assertRaises(FilterError):
            evaluate("x < 1", {"x": None})


class CompiledFilterTests(FilterTestCase):
    def test_compiled_filter_is_reusable_across_records(self) -> None:
        compiled_filter = compile_filter("x > 1")

        match_results = [compiled_filter.matches({"x": number}) for number in (2, 0, 3)]

        self.assertIsInstance(compiled_filter, CompiledFilter)
        self.assertEqual(match_results, [True, False, True])

    def test_filter_consumes_iterable_into_ordered_list(self) -> None:
        records = [{"x": 3}, {"x": 1}, {}, {"x": 2}]
        record_stream: Iterator[Mapping[str, object]] = (record for record in records)

        matched_records = compile_filter("x > 1").filter(record_stream)

        self.assertIsInstance(matched_records, list)
        self.assertEqual(matched_records, [records[0], records[3]])
        self.assertIs(matched_records[0], records[0])

    def test_filter_remains_usable_after_evaluation_error(self) -> None:
        compiled_filter = compile_filter("x > 1")

        with self.assertRaises(FilterEvaluationError):
            compiled_filter.filter([{"x": 2}, {"x": None}])

        self.assertEqual(compiled_filter.filter([{"x": 2}]), [{"x": 2}])


class DeepExpressionTests(FilterTestCase):
    def test_deep_expressions_do_not_exhaust_recursion(self) -> None:
        depth = 50_000
        cases = {
            "parentheses": ("(" * depth + "x == 1" + ")" * depth, True),
            "not chain": ("NOT " * depth + "x == 1", True),
            "and chain": ("x == 1 AND " * depth + "x == 1", True),
            "or chain": ("x == 2 OR " * depth + "x == 1", True),
            "right nested and": ("x == 1 AND (" * depth + "x == 2" + ")" * depth, False),
            "right nested or": ("x == 2 OR (" * depth + "x == 1" + ")" * depth, True),
            "nested not": ("NOT (" * depth + "x == 1" + ")" * depth, True),
        }

        for name, (expression, expected) in cases.items():
            with self.subTest(name):
                result = evaluate(expression, {"x": 1})

                self.assertIs(result, expected)


if __name__ == "__main__":
    unittest.main()
