from collections import ChainMap
from dataclasses import FrozenInstanceError
from types import MappingProxyType
import unittest

from filter_dsl import (
    FilterError,
    FilterEvaluationError,
    FilterSyntaxError,
    compile_filter,
    evaluate,
)


class LexerTests(unittest.TestCase):
    def test_keywords_ignore_case_and_identifiers_keep_case(self):
        expression = "\tNoT (User.Age iN [0, 1]) aNd Active == TrUe\r\n"
        record = {"User": {"Age": 2}, "Active": True}
        self.assertTrue(evaluate(expression, record))
        self.assertFalse(evaluate(expression, {"user": {"Age": 2}, "Active": False}))

    def test_both_quote_styles_decode_escapes(self):
        record = {"x": "a\\b\"c'd\n\t"}
        expressions = [r'''x == "a\\b\"c\'d\n\t"''', r"""x == 'a\\b\"c\'d\n\t'"""]
        for expression in expressions:
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, record))

    def test_numeric_literals(self):
        for literal, expected in [("0", 0), ("42", 42), ("-7", -7), ("3.14", 3.14), ("-0.5", -0.5)]:
            with self.subTest(literal=literal):
                self.assertTrue(evaluate(f"x == {literal}", {"x": expected}))

    def test_integer_longer_than_default_conversion_limit(self):
        literal = "1" + "0" * 5000
        self.assertTrue(evaluate(f"x == -{literal}", {"x": -(10 ** 5000)}))

    def test_lexical_error_offsets(self):
        cases = [
            ('x == "hello', 11),
            ("x == 'abc\\", 10),
            (r"x == '\q'", 6),
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == 3.", 6),
            ("x == @", 5),
            ('x == "é" @', 9),
            ("x == １", 5),
            ("x ==\v1", 4),
        ]
        for expression, offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as raised:
                    compile_filter(expression)
                self.assertIsInstance(raised.exception, FilterError)
                self.assertEqual(raised.exception.offset, offset)
                self.assertTrue(raised.exception.message)


class GrammarTests(unittest.TestCase):
    def test_precedence(self):
        record = {"x": 1, "y": 2, "z": 3}
        cases = [
            ("NOT x == 1 AND y == 0", False),
            ("x == 1 OR y == 0 AND z == 0", True),
            ("NOT ((x == 0 OR y == 2) AND z == 3)", False),
            ("NOT NOT x == 1", True),
            ("(x == 1 OR y == 2) AND z == 0", False),
        ]
        for expression, expected in cases:
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, record), expected)

    def test_repeated_operators_evaluate_left_to_right(self):
        cases = [
            ("a == 1 AND b == 1 AND bad < 0", False),
            ("b == 1 OR a == 1 OR bad < 0", True),
        ]
        for expression, expected in cases:
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, {"a": 1, "b": 0, "bad": None}), expected)

    def test_first_operand_error_precedes_later_short_circuits(self):
        record = {"x": 1, "bad": None}
        cases = [
            "bad < 0 AND x == 0 AND x == 1",
            "bad < 0 OR x == 1 OR x == 0",
        ]
        for expression in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterEvaluationError):
                    evaluate(expression, record)

    def test_nested_groups_and_negations_exceed_python_call_depth(self):
        depth = 2001
        expression = "NOT " * depth + "(" * depth + "x == 1" + ")" * depth
        self.assertFalse(evaluate(expression, {"x": 1}))

    def test_long_boolean_chain_exceeds_python_call_depth(self):
        expression = " AND ".join(["x == 1"] * 2001 + ["y == 2"])
        self.assertTrue(evaluate(expression, {"x": 1, "y": 2}))

    def test_syntax_error_offsets(self):
        cases = [
            ("", 0),
            (" \r\n\t", 4),
            ("x", 1),
            ("x ==", 4),
            ("x == 1 AND", 10),
            ("x == [1]", 5),
            ("x in 1", 5),
            ("x in [1,]", 8),
            ("x in [1", 7),
            ("x in [1 2]", 8),
            ("(x == 1", 7),
            ("x == 1)", 6),
            ("x == 1 y == 2", 7),
            ("x..y == 1", 2),
            ("x.TrUe == 1", 2),
            ("contains == 1", 0),
            ("()", 1),
        ]
        for expression, offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as raised:
                    compile_filter(expression)
                self.assertEqual(raised.exception.offset, offset)


class EvaluationTests(unittest.TestCase):
    def test_dotted_path_traverses_mappings(self):
        profile = MappingProxyType({"age": 21})
        record = ChainMap({}, {"user": {"profile": profile}})
        self.assertTrue(evaluate("user.profile.age >= 18", record))

    def test_missing_fields_and_non_mapping_intermediates(self):
        records = [{}, {"user": {"profile": {}}}, {"user": {"profile": None}}]
        cases = [
            ("== null", False),
            ("!= null", True),
            ("== 1", False),
            ("!= 1", True),
            ("< 1", False),
            ("in [null]", False),
            ('contains "x"', False),
        ]
        for record in records:
            for comparison, expected in cases:
                with self.subTest(record=record, comparison=comparison):
                    self.assertIs(evaluate(f"user.profile.age {comparison}", record), expected)

    def test_equality_is_strict(self):
        cases = [
            (None, "== NuLl", True),
            (None, "!= null", False),
            (True, "!= 1", True),
            (False, "!= 0", True),
            (True, "== 1.0", False),
            (1, "== true", False),
            (1, "== 1.0", True),
            ("1", "== 1", False),
        ]
        for field, comparison, expected in cases:
            with self.subTest(field=field, comparison=comparison):
                self.assertIs(evaluate(f"x {comparison}", {"x": field}), expected)

    def test_ordering_on_valid_types(self):
        cases = [
            (-2, "< -1.5", True),
            (3, "<= 3.0", True),
            (2.5, "> 3", False),
            (3.5, ">= 3", True),
            ("aa", "< 'ab'", True),
            ("b", "> 'c'", False),
            ("z", ">= 'z'", True),
        ]
        for field, comparison, expected in cases:
            with self.subTest(field=field, comparison=comparison):
                self.assertIs(evaluate(f"x {comparison}", {"x": field}), expected)

    def test_ordering_rejects_incompatible_operands(self):
        cases = [(True, "1"), (None, "1"), ([], "1"), ({}, "1"), ("1", "1"), (1, "false")]
        for field, literal in cases:
            with self.subTest(field=field, literal=literal):
                with self.assertRaises(FilterEvaluationError) as raised:
                    evaluate(f"x < {literal}", {"x": field})
                self.assertIsInstance(raised.exception, FilterError)
                self.assertTrue(raised.exception.message)

    def test_membership_uses_strict_equality(self):
        cases = [
            (1, "[]", False),
            (True, "[1, 1.0]", False),
            (1, "[true, 1.0]", True),
            (None, "['a', false, null]", True),
        ]
        for field, literals, expected in cases:
            with self.subTest(field=field, literals=literals):
                self.assertIs(evaluate(f"x in {literals}", {"x": field}), expected)

    def test_containment_on_strings_and_sequences(self):
        cases = [
            ("hello", "CoNtAiNs 'ell'", True),
            ("hello", "contains 'z'", False),
            ([True, 3], "contains 1", False),
            ((True, 1), "contains 1.0", True),
            ([None], "contains null", True),
        ]
        for field, comparison, expected in cases:
            with self.subTest(field=field, comparison=comparison):
                self.assertIs(evaluate(f"x {comparison}", {"x": field}), expected)

    def test_containment_rejects_incompatible_operands(self):
        for field, literal in [("text", "1"), (1, "'x'"), (True, "'x'"), (None, "null"), ({}, "'x'")]:
            with self.subTest(field=field, literal=literal):
                with self.assertRaises(FilterEvaluationError):
                    evaluate(f"x contains {literal}", {"x": field})

    def test_short_circuit_skips_only_the_selected_operand(self):
        record = {"x": 1, "bad": None}
        cases = [
            ("x == 0 AND bad < 1 OR x == 1", True),
            ("x == 1 OR x == 0 AND bad < 1", True),
            ("NOT (x == 1 OR bad < 1) AND bad < 1", False),
        ]
        for expression, expected in cases:
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, record), expected)

        for expression in ("x == 1 AND bad < 1", "(x == 1 OR bad < 1) AND bad < 1"):
            with self.subTest(expression=expression):
                with self.assertRaises(FilterEvaluationError):
                    evaluate(expression, record)


class CompiledFilterTests(unittest.TestCase):
    def test_reuses_filter_across_records_and_iterables(self):
        compiled = compile_filter("age >= 18")
        first, second, third = {"age": 20}, {"age": 17}, {"age": 18}
        self.assertTrue(compiled.matches(first))
        self.assertFalse(compiled.matches(second))
        self.assertEqual(compiled.filter(record for record in (first, second, third)), [first, third])
        self.assertEqual(compiled.filter(iter(())), [])

    def test_compiled_filter_is_immutable(self):
        compiled = compile_filter("x == 1")
        with self.assertRaises(FrozenInstanceError):
            compiled._instructions = ()
