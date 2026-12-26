import unittest
from collections import UserDict, defaultdict
from types import MappingProxyType

from filter_dsl import (
    CompiledFilter,
    FilterError,
    FilterEvaluationError,
    FilterSyntaxError,
    compile_filter,
    evaluate,
)


class LiteralTests(unittest.TestCase):
    def test_keyword_case_and_identifier_boundaries(self) -> None:
        expression = "\tNoT _Or1 == FaLsE\r\nAnD inbox In [TrUe, NuLL] oR note CoNtAiNs 'x'"
        self.assertTrue(evaluate(expression, {"_Or1": True, "inbox": None}))
        self.assertFalse(evaluate(expression, {"_Or1": False, "inbox": True}))

    def test_string_escapes(self) -> None:
        record = {"text": "a\\b\"c'd\ne\t"}
        for expression in (r"""text == "a\\b\"c\'d\ne\t" """, r"""text == 'a\\b\"c\'d\ne\t'"""):
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, record))

    def test_numbers(self) -> None:
        for literal, number in (
            ("42", 42),
            ("-7", -7),
            ("3.14", 3.14),
            ("-0.5", -0.5),
            ("9007199254740993", 9007199254740993),
        ):
            with self.subTest(literal=literal):
                self.assertTrue(evaluate(f"x == {literal}", {"x": number}))


class SyntaxErrorTests(unittest.TestCase):
    def assert_invalid(self, expression: str, offset: int) -> None:
        with self.assertRaises(FilterSyntaxError) as raised:
            compile_filter(expression)
        error = raised.exception
        self.assertIsInstance(error, FilterError)
        self.assertTrue(error.message)
        self.assertEqual(error.offset, offset)

    def test_lexical_offsets(self) -> None:
        for expression, offset in (
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == 3.", 6),
            ("x == 'abc", 9),
            ('x == "a\\', 8),
            (r"x == 'a\q'", 7),
            ("x == 'é' @", 9),
            ("x ==\v1", 4),
            ("é == 1", 0),
        ):
            with self.subTest(expression=expression):
                self.assert_invalid(expression, offset)

    def test_grammar_offsets(self) -> None:
        for expression, offset in (
            ("", 0),
            (" \t\n", 3),
            ("()", 1),
            ("x. == 1", 3),
            ("x 1", 2),
            ("x == ", 5),
            ("x == [1]", 5),
            ("x contains []", 11),
            ("x in 1", 5),
            ("x in [1,]", 8),
            ("x in [1 2]", 8),
            ("x in [1", 7),
            ("(x == 1", 7),
            ("x == 1)", 6),
            ("x == 1 y == 2", 7),
            ("x == 1 AND", 10),
            ("x == 1 OR y == z", 15),
        ):
            with self.subTest(expression=expression):
                self.assert_invalid(expression, offset)

    def test_reserved_path_segments(self) -> None:
        for keyword in ("AND", "Or", "not", "IN", "contains", "true", "false", "NULL"):
            with self.subTest(keyword=keyword):
                self.assert_invalid(f"user.{keyword} == 1", 5)


class BooleanTests(unittest.TestCase):
    def test_precedence_and_parentheses(self) -> None:
        record = {"a": 1, "b": 0, "c": 0}
        self.assertTrue(evaluate("NOT b == 1", record))
        self.assertTrue(evaluate("a == 1 OR b == 1 AND c == 1", record))
        self.assertFalse(evaluate("NOT b == 1 AND c == 1", record))
        self.assertFalse(evaluate("NOT NOT ((a == 1 OR b == 1) AND c == 1)", record))

    def test_short_circuit_chains_from_the_left(self) -> None:
        record = {"a": 1, "b": 0, "c": None}
        self.assertFalse(evaluate("a == 1 AND b == 1 AND c > 0", record))
        self.assertTrue(evaluate("b == 1 OR a == 1 OR c > 0", record))

    def test_short_circuit_stops_at_group_boundary(self) -> None:
        record = {"a": 1, "b": None, "c": 2}
        self.assertTrue(evaluate("a == 0 AND b > 1 OR c == 2", record))
        self.assertFalse(evaluate("(a == 1 OR b > 1) AND c == 0", record))

    def test_required_operands_raise(self) -> None:
        for expression in ("a == 1 AND b > 0", "a == 0 OR b > 0", "b > 0 OR a == 1"):
            with self.subTest(expression=expression), self.assertRaises(FilterEvaluationError):
                evaluate(expression, {"a": 1, "b": None})

    def test_deep_expression(self) -> None:
        expression = "NOT (" * 2000 + "a == 1" + ")" * 2000
        self.assertTrue(evaluate(expression, {"a": 1}))


class FieldTests(unittest.TestCase):
    def test_nested_mappings(self) -> None:
        record = UserDict({"user": MappingProxyType({"profile": {"age": 23}})})
        self.assertTrue(evaluate("user.profile.age == 23", record))
        self.assertFalse(evaluate("User.profile.age == 23", record))

    def test_missing_and_null(self) -> None:
        for record, is_null in (({}, False), ({"user": 3}, False), ({"user": {"age": None}}, True)):
            with self.subTest(record=record):
                self.assertIs(evaluate("user.age == null", record), is_null)
                self.assertIs(evaluate("user.age != null", record), not is_null)
                self.assertIs(evaluate("user.age in [null]", record), is_null)

    def test_missing_values_skip_type_checks(self) -> None:
        record: defaultdict[str, int] = defaultdict(int)
        for expression in ("x < 1", "x contains 0", "x == 0"):
            with self.subTest(expression=expression):
                self.assertFalse(evaluate(expression, record))
        self.assertEqual(record, {})


class ComparisonTests(unittest.TestCase):
    def test_strict_equality(self) -> None:
        for field, literal, equal in (
            (True, "1", False),
            (False, "0", False),
            (True, "1.0", False),
            (1, "true", False),
            (1, "1.0", True),
            ("1", "1", False),
        ):
            with self.subTest(field=field, literal=literal):
                self.assertIs(evaluate(f"x == {literal}", {"x": field}), equal)
                self.assertIs(evaluate(f"x != {literal}", {"x": field}), not equal)

    def test_ordering(self) -> None:
        record = {"count": 2, "name": "beta"}
        for expression, expected in (
            ("count < 2.5", True),
            ("count > 2", False),
            ("name <= 'beta'", True),
            ("name >= 'gamma'", False),
        ):
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, record), expected)

    def test_membership(self) -> None:
        self.assertFalse(evaluate("x in []", {"x": 0}))
        self.assertFalse(evaluate("x in [0, 1.0]", {"x": True}))
        self.assertTrue(evaluate("x in ['one', null, false, 2.0]", {"x": 2}))

    def test_containment(self) -> None:
        self.assertTrue(evaluate("x contains 'bc'", {"x": "abcd"}))
        self.assertFalse(evaluate("x contains 'BC'", {"x": "abcd"}))
        self.assertFalse(evaluate("x contains 1", {"x": [True]}))
        self.assertTrue(evaluate("x contains null", {"x": (1, None)}))

    def test_invalid_operands(self) -> None:
        for field, comparison in (
            (None, "> 0"),
            (True, "<= 1"),
            (0, "> false"),
            ("1", "< 2"),
            ([], ">= 1"),
            ({}, "< 'a'"),
            ("abc", "contains 1"),
            (1, "contains 1"),
            (False, "contains false"),
            (None, "contains null"),
            ({}, "contains 'x'"),
        ):
            with self.subTest(field=field, comparison=comparison):
                with self.assertRaises(FilterEvaluationError) as raised:
                    evaluate(f"x {comparison}", {"x": field})
                self.assertIsInstance(raised.exception, FilterError)
                self.assertTrue(raised.exception.message)


class CompiledFilterTests(unittest.TestCase):
    def test_reuse_across_records_and_iterables(self) -> None:
        query = compile_filter("age >= 18 AND role in ['editor', 'author']")
        records = [
            {"age": 23, "role": "author"},
            {"age": 17, "role": "editor"},
            {"age": 42, "role": "editor"},
        ]
        self.assertIsInstance(query, CompiledFilter)
        self.assertTrue(query.matches(records[0]))
        self.assertFalse(query.matches(records[1]))
        self.assertEqual(query.filter(iter(records)), [records[0], records[2]])
        self.assertEqual(query.filter([]), [])

    def test_immutable(self) -> None:
        query = compile_filter("x == 1")
        with self.assertRaises((AttributeError, TypeError)):
            setattr(query, "matches", None)
