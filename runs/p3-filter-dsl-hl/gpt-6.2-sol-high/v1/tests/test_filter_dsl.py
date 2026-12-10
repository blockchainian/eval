import unittest
from collections import ChainMap, UserDict, defaultdict
from dataclasses import FrozenInstanceError

from filter_dsl import (
    FilterError,
    FilterEvaluationError,
    FilterSyntaxError,
    compile_filter,
    evaluate_filter,
)


class LexerTests(unittest.TestCase):
    def test_ascii_whitespace_and_case_insensitive_keywords(self) -> None:
        expression = '\t NoT (_enabled2 == FaLsE\r\n aNd name CoNtAiNs "a") oR x In [TrUe, nUlL] '
        self.assertTrue(evaluate_filter(expression, {"_enabled2": False, "name": "a", "x": None}))
        self.assertFalse(evaluate_filter(expression, {"_enabled2": False, "name": "a", "x": 1}))
        self.assertFalse(evaluate_filter("Name == 1", {"name": 1}))

    def test_both_quotes_allow_all_supported_escapes(self) -> None:
        for expression in (r'''x == "a\\b\"c\'d\ne\tf"''', r"""x == 'a\\b\"c\'d\ne\tf'"""):
            with self.subTest(expression=expression):
                self.assertTrue(evaluate_filter(expression, {"x": "a\\b\"c'd\ne\tf"}))

    def test_signed_integer_and_fractional_literals(self) -> None:
        cases = (("0", 0), ("42", 42), ("-7", -7), ("3.14", 3.14), ("-0.5", -0.5))
        for spelling, value in cases:
            with self.subTest(spelling=spelling):
                self.assertTrue(evaluate_filter(f"x == {spelling}", {"x": value}))

        self.assertTrue(evaluate_filter("x == 9007199254740993", {"x": 9007199254740993}))
        self.assertTrue(evaluate_filter("x == -1" + "0" * 4500, {"x": -(10**4500)}))

    def test_lexical_error_offsets(self) -> None:
        cases = (
            ('x == "abc', 9),
            ("x == 'abc\\", 10),
            (r'x == "\q"', 6),
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == 3.", 6),
            ("x == @", 5),
            ('x == "é" @', 9),
            ("x == \f1", 5),
            ("x == ١", 5),
        )
        for expression, offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as error:
                    compile_filter(expression)
                self.assertEqual(error.exception.offset, offset)
                self.assertTrue(error.exception.message)
                self.assertIsInstance(error.exception, FilterError)


class GrammarTests(unittest.TestCase):
    def test_precedence_and_grouping(self) -> None:
        record = {"a": True, "b": True, "c": False}
        self.assertTrue(evaluate_filter("a == true OR b == true AND c == true", record))
        self.assertFalse(evaluate_filter("(a == true OR (b == true)) AND c == true", record))
        self.assertFalse(evaluate_filter("NOT a == true AND c == true", record))
        self.assertTrue(evaluate_filter("NOT (a == true AND c == true)", record))
        self.assertTrue(evaluate_filter("NOT NOT a == true", record))
        self.assertFalse(evaluate_filter("NOT NOT NOT a == true", record))

    def test_deep_grouping_and_boolean_chains(self) -> None:
        grouped = "(" * 1500 + "a == 1" + ")" * 1500
        chained = " AND ".join([grouped] + ["a == 1"] * 1500)
        self.assertTrue(evaluate_filter(chained, {"a": 1}))

    def test_syntax_error_offsets(self) -> None:
        cases = (
            ("", 0),
            (" \t\n", 3),
            ("x", 1),
            ("x ==", 4),
            ("x == y", 5),
            ("x == [1]", 5),
            ("x in 1", 5),
            ("x contains [1]", 11),
            ("x in [1,]", 8),
            ("x in [[1]]", 6),
            ("x in [1 2]", 8),
            ("(x == 1", 7),
            ("x in [1", 7),
            ("x == 1 y", 7),
            ("x == 1)", 6),
            ("x == 1 AND", 10),
            ("()", 1),
            ("x..y == 1", 2),
        )
        for expression, offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as error:
                    evaluate_filter(expression, {})
                self.assertEqual(error.exception.offset, offset)

    def test_reserved_keywords_cannot_be_path_segments(self) -> None:
        for keyword in ("aNd", "oR", "nOt", "iN", "cOnTaInS", "tRuE", "fAlSe", "nUlL"):
            with self.subTest(keyword=keyword):
                with self.assertRaises(FilterSyntaxError) as error:
                    compile_filter(f"user.{keyword} == 1")
                self.assertEqual(error.exception.offset, 5)


class FieldResolutionTests(unittest.TestCase):
    def test_each_path_step_supports_mappings(self) -> None:
        record = ChainMap({}, {"user": UserDict({"profile": {"age": 21}})})
        self.assertTrue(evaluate_filter("user.profile.age == 21", record))
        self.assertFalse(evaluate_filter("user.profile.age == 21", {"user.profile.age": 21}))

    def test_missing_fields_differ_from_present_nulls(self) -> None:
        for record in ({}, {"user": None}, {"user": []}, {"user": {}}):
            with self.subTest(record=record):
                self.assertFalse(evaluate_filter("user.age == null", record))
                self.assertTrue(evaluate_filter("user.age != null", record))
                self.assertFalse(evaluate_filter("user.age < null", record))
                self.assertFalse(evaluate_filter("user.age in [null]", record))
                self.assertFalse(evaluate_filter("user.age contains 1", record))

        record = {"user": {"age": None}}
        self.assertTrue(evaluate_filter("user.age == null", record))
        self.assertFalse(evaluate_filter("user.age != null", record))
        self.assertTrue(evaluate_filter("user.age in [null]", record))

    def test_missing_keys_do_not_trigger_default_factory(self) -> None:
        record: defaultdict[str, int] = defaultdict(int)
        self.assertFalse(evaluate_filter("x == 0", record))
        self.assertEqual(record, {})


class ComparisonTests(unittest.TestCase):
    def test_strict_equality_and_inequality(self) -> None:
        cases = (
            (True, "1", False),
            (True, "1.0", False),
            (False, "0", False),
            (1, "true", False),
            (0.0, "false", False),
            (1, "1.0", True),
            (1.0, "1", True),
            (True, "true", True),
            (False, "false", True),
            ("1", "1", False),
            ("1", "'1'", True),
            (None, "'null'", False),
        )
        for value, literal, equal in cases:
            with self.subTest(value=value, literal=literal):
                self.assertIs(evaluate_filter(f"x == {literal}", {"x": value}), equal)
                self.assertIs(evaluate_filter(f"x != {literal}", {"x": value}), not equal)

    def test_numeric_and_string_ordering(self) -> None:
        cases = (
            ("x < 2.5", 2, True),
            ("x <= 2.0", 2, True),
            ("x > -3", -2.5, True),
            ("x >= -2", -2.5, False),
            ("x > 2", 2, False),
            ("x >= 'apple'", "apple", True),
            ("x < 'banana'", "apple", True),
            ("x <= 'Apple'", "apple", False),
        )
        for expression, value, expected in cases:
            with self.subTest(expression=expression, value=value):
                self.assertIs(evaluate_filter(expression, {"x": value}), expected)

    def test_ordering_rejects_unsupported_types(self) -> None:
        cases = (
            ("x < 2", True),
            ("x <= 2", None),
            ("x > 2", "3"),
            ("x >= 2", [3]),
            ("x > 2", {"value": 3}),
            ("x < false", 1),
            ("x <= null", None),
        )
        for expression, value in cases:
            with self.subTest(expression=expression, value=value):
                with self.assertRaises(FilterEvaluationError) as error:
                    evaluate_filter(expression, {"x": value})
                self.assertTrue(error.exception.message)
                self.assertIsInstance(error.exception, FilterError)

    def test_membership_uses_strict_equality(self) -> None:
        self.assertFalse(evaluate_filter("x in []", {"x": None}))
        self.assertFalse(evaluate_filter("x in [0, 1.0, null]", {"x": True}))
        self.assertFalse(evaluate_filter("x in [false, true]", {"x": 0}))
        self.assertTrue(evaluate_filter("x in [false, 1, 'other']", {"x": 1.0}))
        self.assertTrue(evaluate_filter("x in [1, 'a']", {"x": "a"}))

    def test_string_containment(self) -> None:
        self.assertTrue(evaluate_filter("x contains 'ell'", {"x": "hello"}))
        self.assertTrue(evaluate_filter("x contains ''", {"x": "hello"}))
        self.assertFalse(evaluate_filter("x contains 'ELL'", {"x": "hello"}))

    def test_list_and_tuple_containment_use_strict_equality(self) -> None:
        for value in ([False, 1.0, None], (False, 1.0, None)):
            with self.subTest(value=value):
                record = {"x": value}
                self.assertFalse(evaluate_filter("x contains 0", record))
                self.assertFalse(evaluate_filter("x contains true", record))
                self.assertTrue(evaluate_filter("x contains 1", record))
                self.assertTrue(evaluate_filter("x contains null", record))

    def test_containment_rejects_unsupported_types(self) -> None:
        for value in (1, True, None, {"a": 1}, {"a"}):
            with self.subTest(value=value):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_filter("x contains 'a'", {"x": value})

        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("x contains 1", {"x": "123"})


class BooleanTests(unittest.TestCase):
    def test_short_circuit_skips_invalid_ordering(self) -> None:
        record = {"a": True, "b": None}
        self.assertFalse(evaluate_filter("a == false AND b > 0", record))
        self.assertTrue(evaluate_filter("a == true OR b > 0", record))

        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("a == true AND b > 0", record)
        with self.assertRaises(FilterEvaluationError):
            evaluate_filter("a == false OR b > 0", record)

    def test_and_or_chains_visit_operands_left_to_right(self) -> None:
        class TrackedRecord(dict[str, object]):
            reads: list[str]

            def __getitem__(self, key: str) -> object:
                self.reads.append(key)
                return super().__getitem__(key)

        for operator, left, terminal in (("AND", True, False), ("OR", False, True)):
            with self.subTest(operator=operator):
                record = TrackedRecord(a=left, b=left, c=terminal, d=None)
                record.reads = []
                expression = f" {operator} ".join(("a == true", "b == true", "c == true", "d > 0"))
                self.assertIs(evaluate_filter(expression, record), terminal)
                self.assertEqual(record.reads, ["a", "b", "c"])


class CompiledFilterTests(unittest.TestCase):
    def test_reuse_across_single_records_and_iterables(self) -> None:
        compiled = compile_filter("user.age >= 18 AND active == true")
        first = {"user": {"age": 18}, "active": True}
        second = {"user": {"age": 17}, "active": True}
        third = {"user": {"age": 42}, "active": True}
        self.assertTrue(compiled.matches(first))
        self.assertFalse(compiled.matches(second))
        self.assertTrue(compiled.matches(third))

        result = compiled.filter(record for record in (first, second, third, first))
        self.assertEqual(result, [first, third, first])
        self.assertIs(result[0], first)
        self.assertEqual(compiled.filter([]), [])

    def test_immutable_after_compiling(self) -> None:
        compiled = compile_filter("x in [1]")
        with self.assertRaises(FrozenInstanceError):
            setattr(compiled, "_root", None)

        self.assertTrue(compiled.matches({"x": 1}))
