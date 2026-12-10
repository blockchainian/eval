from collections import UserDict
from dataclasses import FrozenInstanceError
from types import MappingProxyType
import unittest

from filter_dsl import (
    CompiledFilter,
    FilterError,
    FilterEvaluationError,
    FilterSyntaxError,
    compile_filter,
    evaluate_filter,
)
from filter_dsl._syntax import Boolean, Comparison


class LexicalTests(unittest.TestCase):
    def test_keywords_and_ascii_whitespace(self) -> None:
        source = '\tNoT \r\nFLAG == FaLsE aNd (x iN [NuLl] oR text CoNtAiNs "!")'
        self.assertTrue(evaluate_filter(source, {"FLAG": True, "x": None}))
        self.assertTrue(evaluate_filter("_true1 == TrUe", {"_true1": True}))

    def test_both_string_quotes_and_all_escapes(self) -> None:
        for source in (r'''x == "a\\b\"\'\n\t"''', r"""x == 'a\\b\"\'\n\t'"""):
            with self.subTest(source=source):
                self.assertTrue(evaluate_filter(source, {"x": "a\\b\"'\n\t"}))

        self.assertTrue(evaluate_filter('x == "中文"', {"x": "中文"}))
        self.assertTrue(evaluate_filter("x == ''", {"x": ""}))

    def test_integer_and_float_literals(self) -> None:
        cases = (("0", 0), ("42", 42), ("-7", -7),
                 ("3.14", 3.14), ("-0.5", -0.5), ("001", 1))
        for literal, expected in cases:
            with self.subTest(literal=literal):
                compiled = compile_filter(f"x == {literal}")
                comparison = compiled._expression
                self.assertIsInstance(comparison, Comparison)
                self.assertIs(type(comparison.operand), type(expected))
                self.assertTrue(compiled.matches({"x": expected}))

        self.assertTrue(evaluate_filter(f"x == 1{'0' * 5000}", {"x": 10**5000}))

    def test_lexical_error_offsets(self) -> None:
        cases = (
            ('x == "abc', 9),
            ("x == 'abc\\", 10),
            (r'x == "a\q"', 7),
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == -.5", 5),
            ("x == 3.", 6),
            ("x == @", 5),
            ("x == ١", 5),
            ('x == "é" \u00a0', 9),
        )
        for source, offset in cases:
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as caught:
                    compile_filter(source)

                self.assertEqual(caught.exception.offset, offset)
                self.assertIsInstance(caught.exception, FilterError)
                self.assertTrue(caught.exception.message)


class GrammarTests(unittest.TestCase):
    def test_precedence_and_chained_not(self) -> None:
        record = {"a": 1, "b": 2}
        self.assertTrue(evaluate_filter("a == 1 OR a == 0 AND b == 0", record))
        self.assertFalse(evaluate_filter("NOT a == 1 AND b == 0", record))
        self.assertTrue(evaluate_filter("NOT NOT (a == 1 AND (b == 2))", record))
        self.assertFalse(evaluate_filter("NOT (NOT (a == 1) OR b == 2)", record))

    def test_and_or_are_left_associative(self) -> None:
        for operator in ("and", "or"):
            with self.subTest(operator=operator):
                compiled = compile_filter(f"a == 1 {operator} b == 2 {operator} c == 3")
                root = compiled._expression
                self.assertIsInstance(root, Boolean)
                self.assertIsInstance(root.left, Boolean)
                self.assertEqual(root.left.left.path, ("a",))
                self.assertEqual(root.left.right.path, ("b",))
                self.assertEqual(root.right.path, ("c",))

    def test_dotted_fields_and_lists(self) -> None:
        record = {"user": {"profile": {"age": 2}}}
        self.assertTrue(evaluate_filter("user.profile.age IN [1, 2, null, '3']", record))
        self.assertFalse(evaluate_filter("user.profile.age IN []", record))

    def test_syntax_error_offsets(self) -> None:
        cases = (
            ("", 0),
            (" \r\t\n", 4),
            ("x ==", 4),
            ("x", 1),
            ("x.", 2),
            ("x == 1 and", 10),
            ("OR x == 1", 0),
            ("x == [1]", 5),
            ("x contains [1]", 11),
            ("x in 1", 5),
            ("x in [[1]]", 6),
            ("x in [1,]", 8),
            ("x in [1 2]", 8),
            ("x in [1", 7),
            ("(x == 1", 7),
            ("()", 1),
            ("x == 1)", 6),
            ("x == 1 y", 7),
            ("x.true == 1", 2),
            ("AND == 1", 0),
            ("x == y", 5),
        )
        for source, offset in cases:
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as caught:
                    compile_filter(source)

                self.assertEqual(caught.exception.offset, offset)

    def test_deep_groups_and_long_chains(self) -> None:
        source = "(" * 1500 + "NOT " * 1500 + "x == 1" + ")" * 1500
        self.assertTrue(evaluate_filter(source, {"x": 1}))
        self.assertTrue(evaluate_filter(" AND ".join(["x == 1"] * 1500), {"x": 1}))


class EqualityTests(unittest.TestCase):
    def test_mapping_lookup_distinguishes_missing_and_null(self) -> None:
        record = UserDict({"user": MappingProxyType({"name": None, "age": 2})})
        self.assertTrue(evaluate_filter("user.name == null AND user.age == 2", record))
        self.assertFalse(evaluate_filter("user.name != null", record))
        self.assertFalse(evaluate_filter("user.age.value == null", record))
        self.assertTrue(evaluate_filter("user.age.value != null", record))
        self.assertFalse(evaluate_filter("user.Name == null", record))
        self.assertTrue(evaluate_filter("absent != 2", record))

    def test_equality_and_membership_share_strict_types(self) -> None:
        cases = (
            (True, "1", False),
            (True, "1.0", False),
            (False, "0", False),
            (0, "false", False),
            (1, "1.0", True),
            (True, "true", True),
            (None, "null", True),
            ("1", "1", False),
            ("text", "'text'", True),
            ([1], "1", False),
        )
        for value, literal, expected in cases:
            with self.subTest(value=value, literal=literal):
                record = {"x": value}
                self.assertEqual(evaluate_filter(f"x == {literal}", record), expected)
                self.assertEqual(evaluate_filter(f"x != {literal}", record), not expected)
                self.assertEqual(evaluate_filter(f"x in ['other', {literal}]", record), expected)

        self.assertFalse(evaluate_filter("x in [null]", {}))


class OrderingTests(unittest.TestCase):
    def test_ordering_numbers_and_strings(self) -> None:
        self.assertTrue(evaluate_filter('x >= 2 AND x <= 2.0 AND x > -1', {"x": 2}))
        self.assertTrue(evaluate_filter('x >= "ab" AND x < "ac"', {"x": "ab"}))
        self.assertFalse(evaluate_filter("x > 2", {"x": 2.0}))
        self.assertFalse(evaluate_filter("x < true", {}))

    def test_invalid_ordering_raises_evaluation_error(self) -> None:
        cases = ((True, "1"), (None, "1"), (1, "false"), (1, "null"),
                 ("1", "1"), (1, '"1"'), ([1], "1"), ({}, "1"))
        for value, literal in cases:
            with self.subTest(value=value, literal=literal):
                with self.assertRaises(FilterEvaluationError) as caught:
                    evaluate_filter(f"x <= {literal}", {"x": value})

                self.assertIsInstance(caught.exception, FilterError)
                self.assertTrue(caught.exception.message)


class ContainmentTests(unittest.TestCase):
    def test_strings_lists_and_tuples(self) -> None:
        self.assertTrue(evaluate_filter('x contains "él"', {"x": "vélo"}))
        self.assertFalse(evaluate_filter('x contains "ÉL"', {"x": "vélo"}))
        self.assertTrue(evaluate_filter('x contains ""', {"x": ""}))
        self.assertTrue(evaluate_filter("x contains 1.0", {"x": [False, 1]}))
        self.assertTrue(evaluate_filter("x contains null", {"x": (False, None)}))
        self.assertFalse(evaluate_filter("x contains 1", {"x": (True,)}))
        self.assertFalse(evaluate_filter("x contains true", {"x": [1, 0.0]}))
        self.assertFalse(evaluate_filter("x contains null", {"x": []}))
        self.assertFalse(evaluate_filter("x.y contains null", {"x": True}))

    def test_invalid_containment_raises_evaluation_error(self) -> None:
        for value in ("1", 1, False, None, {1: True}, {1}):
            with self.subTest(value=value):
                with self.assertRaises(FilterEvaluationError):
                    evaluate_filter("x contains 1", {"x": value})


class BooleanEvaluationTests(unittest.TestCase):
    def test_short_circuits_nested_and_chained_expressions(self) -> None:
        record = {"ok": True, "bad": None}
        self.assertFalse(evaluate_filter("ok == false AND bad > 0 AND bad < 0", record))
        self.assertTrue(evaluate_filter("ok == true OR bad > 0 OR bad < 0", record))
        self.assertTrue(evaluate_filter("NOT (ok == false AND bad > 0)", record))
        self.assertFalse(evaluate_filter("ok == false AND bad > 0 OR ok == false", record))

    def test_evaluates_required_operands_in_order(self) -> None:
        record = {"ok": True, "first": None, "second": False}
        for source in (
            "ok == true AND first > 0 AND second > 0",
            "ok == false OR first > 0 OR second > 0",
            "first > 0 OR ok == true",
        ):
            with self.subTest(source=source):
                with self.assertRaisesRegex(FilterEvaluationError, "first"):
                    evaluate_filter(source, record)


class CompiledFilterTests(unittest.TestCase):
    def test_reuses_filter_and_preserves_record_order_and_identity(self) -> None:
        compiled = compile_filter("age >= 18 AND active == true")
        self.assertIsInstance(compiled, CompiledFilter)
        first = {"age": 21, "active": True}
        second = {"age": 17, "active": True}
        third = {"age": 18, "active": True}
        self.assertTrue(compiled.matches(first))
        self.assertFalse(compiled.matches(second))

        matched = compiled.filter(iter([first, second, third, first]))
        self.assertIsInstance(matched, list)
        self.assertEqual(matched, [first, third, first])
        self.assertIs(matched[0], first)
        self.assertIs(matched[1], third)
        self.assertEqual(compiled.filter([]), [])

    def test_compiled_expression_is_immutable(self) -> None:
        compiled = compile_filter("x == 1")
        with self.assertRaises(FrozenInstanceError):
            setattr(compiled, "_expression", None)
        with self.assertRaises(FrozenInstanceError):
            setattr(compiled._expression, "operand", 2)
