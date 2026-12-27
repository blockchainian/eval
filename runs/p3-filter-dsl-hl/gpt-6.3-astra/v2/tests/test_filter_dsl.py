import unittest
from collections import UserDict

from filter_dsl import (
    CompiledFilter,
    FilterError,
    FilterEvaluationError,
    FilterSyntaxError,
    compile_filter,
    evaluate,
)


class FilterLiteralTests(unittest.TestCase):
    def test_mixed_case_keywords_and_ascii_whitespace(self) -> None:
        expression = "\tNoT active == FaLsE\r\nAnD tags CoNtAiNs TrUe oR id In [NuLl]"

        self.assertTrue(evaluate(expression, {"active": True, "tags": [True]}))
        self.assertTrue(evaluate(expression, {"active": False, "id": None}))

    def test_string_escapes_in_both_quote_styles(self) -> None:
        record = {"text": "a\\b\"c'd\ne\tf"}
        for expression in (r"""text == 'a\\b\"c\'d\ne\tf'""", r'''text == "a\\b\"c\'d\ne\tf"'''):
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, record))

    def test_signed_integer_and_fractional_literals(self) -> None:
        for literal, number in (("42", 42), ("-7", -7), ("3.14", 3.14), ("-0.5", -0.5)):
            with self.subTest(literal=literal):
                self.assertTrue(evaluate(f"x == {literal}", {"x": number}))


class FilterSyntaxTests(unittest.TestCase):
    def assert_error_offsets(self, offsets: dict[str, int]) -> None:
        for expression, offset in offsets.items():
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as caught:
                    compile_filter(expression)

                error = caught.exception
                self.assertIsInstance(error, FilterError)
                self.assertTrue(error.message)
                self.assertEqual(error.offset, offset)

    def test_lexical_errors(self) -> None:
        self.assert_error_offsets({
            "x == 'abc": 9,
            'x == "abc\\': 10,
            r"x == 'a\q'": 7,
            "x = 1": 2,
            "x ! 1": 2,
            "x == -": 5,
            "x == 3.": 6,
            "x == 'é' @": 9,
            "é == 1": 0,
            "x\v== 1": 1,
        })

    def test_invalid_expressions(self) -> None:
        self.assert_error_offsets({
            "": 0,
            " \t\n": 3,
            "x": 1,
            "x ==": 4,
            "x == 1 AND": 10,
            "NOT": 3,
            "()": 1,
            "(x == 1": 7,
            "x == 1)": 6,
            "x == 1 y == 2": 7,
            "x..y == 1": 2,
            "x == y": 5,
            "x == [1]": 5,
            "x contains []": 11,
            "x in 1": 5,
            "x in [1,]": 8,
            "x in [1": 7,
            "x in [1 2]": 8,
            "x in [[1]]": 6,
        })

    def test_keywords_are_reserved_in_paths(self) -> None:
        keywords = ("and", "or", "not", "in", "contains", "true", "false", "null")
        self.assert_error_offsets({f"user.{word.upper()} == 1": 5 for word in keywords})


class FilterLogicTests(unittest.TestCase):
    def test_operator_precedence_and_grouping(self) -> None:
        record = {"a": True, "b": False, "c": False}
        for expression, expected in (
            ("a == true OR b == true AND c == true", True),
            ("NOT a == true AND b == true", False),
            ("((a == true OR b == true) AND c == true)", False),
            ("NOT NOT a == true", True),
        ):
            with self.subTest(expression=expression):
                self.assertEqual(evaluate(expression, record), expected)

    def test_chains_short_circuit_from_the_left(self) -> None:
        record = {"x": 1, "bad": None}
        self.assertFalse(evaluate("x == 1 AND x == 2 AND bad < 3", record))
        self.assertTrue(evaluate("x == 2 OR x == 1 OR bad < 3", record))

    def test_reached_errors_are_not_skipped(self) -> None:
        for expression in ("x == 1 AND bad < 3 AND x == 2", "x == 2 OR bad < 3 OR x == 1"):
            with self.subTest(expression=expression):
                with self.assertRaises(FilterEvaluationError):
                    evaluate(expression, {"x": 1, "bad": None})

    def test_deep_expressions(self) -> None:
        depth = 2000
        expression = "NOT (" * depth + " AND ".join(["x == 1"] * depth) + ")" * depth

        self.assertTrue(evaluate(expression, {"x": 1}))


class FilterFieldTests(unittest.TestCase):
    def test_nested_mapping_lookup_preserves_identifier_case(self) -> None:
        record = UserDict({"User": UserDict({"_profile2": {"age": 30}})})

        self.assertTrue(evaluate("User._profile2.age == 30", record))
        self.assertFalse(evaluate("user._profile2.age == 30", record))

    def test_missing_fields_across_operators(self) -> None:
        for comparison, expected in (
            ("== null", False),
            ("!= null", True),
            ("< 2", False),
            ("in [null]", False),
            ("contains null", False),
        ):
            with self.subTest(comparison=comparison):
                self.assertEqual(evaluate(f"user.age {comparison}", {"user": {}}), expected)

    def test_non_mapping_intermediate_is_missing(self) -> None:
        self.assertFalse(evaluate("user.age == null", {"user": 3}))

    def test_present_null(self) -> None:
        self.assertTrue(evaluate("age == null", {"age": None}))
        self.assertFalse(evaluate("age != null", {"age": None}))


class FilterComparisonTests(unittest.TestCase):
    def test_strict_equality(self) -> None:
        for field, comparison, expected in (
            (True, "!= 1", True),
            (False, "== 0", False),
            (True, "== 1.0", False),
            (1, "== true", False),
            (1, "== 1.0", True),
        ):
            with self.subTest(field=field, comparison=comparison):
                self.assertEqual(evaluate(f"x {comparison}", {"x": field}), expected)

    def test_numeric_and_string_ordering(self) -> None:
        for field, comparison, expected in (
            (2, "< 2.5", True),
            (2.0, "<= 2", True),
            ("ab", "> 'abc'", False),
            ("b", ">= 'b'", True),
        ):
            with self.subTest(comparison=comparison):
                self.assertEqual(evaluate(f"x {comparison}", {"x": field}), expected)

    def test_invalid_operand_types(self) -> None:
        for field, comparison in (
            (True, "< 2"),
            (1, ">= false"),
            (None, "> 0"),
            ("1", "<= 2"),
            ([], "< 2"),
            ({}, "> 1"),
            ("abc", "contains 1"),
            (1, "contains 1"),
            (None, "contains null"),
            ({}, "contains 'key'"),
        ):
            with self.subTest(field=field, comparison=comparison):
                with self.assertRaises(FilterEvaluationError) as caught:
                    evaluate(f"x {comparison}", {"x": field})

                self.assertIsInstance(caught.exception, FilterError)
                self.assertTrue(caught.exception.message)

    def test_membership_uses_strict_equality(self) -> None:
        self.assertFalse(evaluate("x in []", {"x": None}))
        expression = "x in [false, 1.0, null, 'red']"
        for field, expected in ((0, False), (1, True), (None, True), ("red", True)):
            with self.subTest(field=field):
                self.assertEqual(evaluate(expression, {"x": field}), expected)

    def test_contains_substrings_or_whole_elements(self) -> None:
        for field, literal, expected in (
            ("abc", "'bc'", True),
            (["abc"], "'bc'", False),
            ([True], "1", False),
            ((0, "abc"), "0.0", True),
        ):
            with self.subTest(field=field, literal=literal):
                self.assertEqual(evaluate(f"x contains {literal}", {"x": field}), expected)


class CompiledFilterTests(unittest.TestCase):
    def test_reuse_for_single_records_and_iterables(self) -> None:
        age_filter = compile_filter("age >= 18")
        records = [{"age": 32}, {"age": 17}, {"age": 18}]

        self.assertIsInstance(age_filter, CompiledFilter)
        self.assertTrue(age_filter.matches(records[0]))
        self.assertFalse(age_filter.matches(records[1]))
        self.assertEqual(age_filter.filter(iter(records)), [records[0], records[2]])

    def test_cannot_replace_match_method(self) -> None:
        age_filter = compile_filter("age >= 18")

        with self.assertRaises((AttributeError, TypeError)):
            setattr(age_filter, "matches", None)
