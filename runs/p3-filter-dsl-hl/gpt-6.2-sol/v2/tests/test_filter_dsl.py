from collections import UserDict, defaultdict
from dataclasses import FrozenInstanceError
import unittest

from p3_filter_dsl import (
    FilterError,
    FilterEvaluationError,
    FilterSyntaxError,
    compile_filter,
    evaluate,
)


class SyntaxTests(unittest.TestCase):
    def assert_offsets(self, cases: dict[str, int]) -> None:
        for expression, offset in cases.items():
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as caught:
                    compile_filter(expression)

                self.assertIsInstance(caught.exception, FilterError)
                self.assertEqual(caught.exception.offset, offset)
                self.assertTrue(caught.exception.message)

    def test_keywords_and_ascii_whitespace(self) -> None:
        expression = "NoT\tFlag == FaLsE\r AnD\n(value In [NuLl] oR name CoNtAiNs 'z')"
        self.assertTrue(evaluate(expression, {"Flag": True, "value": None}))
        self.assertFalse(evaluate(expression, {"flag": True, "name": "abc"}))
        self.assertTrue(evaluate("_and1.TrUe2 == tRuE", {"_and1": {"TrUe2": True}}))

    def test_reserved_words_cannot_be_path_segments(self) -> None:
        self.assert_offsets(
            {f"x.{word} == 1": 2 for word in (
                "AND", "OR", "NOT", "IN", "CONTAINS", "true", "false", "null"
            )}
        )

    def test_strings_and_escapes(self) -> None:
        value = "a\\\"'\n\tz"
        for expression in (r"""x == "a\\\"\'\n\tz" """, r"""x == 'a\\\"\'\n\tz' """):
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, {"x": value}))

        self.assertTrue(evaluate("""x == "it's" AND y == 'say "hi"'""", {
            "x": "it's",
            "y": 'say "hi"',
        }))

    def test_numbers(self) -> None:
        cases = {"0": 0, "42": 42, "-7": -7, "3.14": 3.14, "-0.5": -0.5, "007": 7}
        for literal, value in cases.items():
            with self.subTest(literal=literal):
                self.assertTrue(evaluate(f"x == {literal}", {"x": value}))

        long_literal = "1" + "0" * 5000
        self.assertTrue(evaluate(f"x == {long_literal}", {"x": 10**5000}))

    def test_lexical_error_offsets(self) -> None:
        self.assert_offsets({
            'x == "abc': 9,
            "x == 'abc": 9,
            "x == 'abc\\": 10,
            r"x == 'a\q'": 7,
            r'x == "\z"': 6,
            "x = 1": 2,
            "x ! 1": 2,
            "x == -": 5,
            "x == -a": 5,
            "x == 3.": 6,
            "x == 1 @": 7,
            "x == '😀' @": 9,
            "x == ١": 5,
            "x\v== 1": 1,
            "é == 1": 0,
        })

    def test_grammar_error_offsets(self) -> None:
        self.assert_offsets({
            "": 0,
            " \t\r\n": 4,
            "x": 1,
            "x ==": 4,
            "== 1": 0,
            "x == y": 5,
            "x == [1]": 5,
            "x in 1": 5,
            "x in [1,]": 8,
            "x in [[1]]": 6,
            "x in [1 2]": 8,
            "x in [1": 7,
            "(x == 1": 7,
            "()": 1,
            "not": 3,
            "x == 1 and ": 11,
            "x == 1 x == 2": 7,
            "x == 1)": 6,
            "x..y == 1": 2,
            "x.": 2,
        })


class ComparisonTests(unittest.TestCase):
    def test_dotted_path_through_mappings(self) -> None:
        record = UserDict({"user": UserDict({"profile": {"age": 23}})})
        self.assertTrue(evaluate("user.profile.age == 23", record))
        for record in ({}, {"user": None}, {"user": [{"profile": {"age": 23}}]}):
            with self.subTest(record=record):
                self.assertFalse(evaluate("user.profile.age == 23", record))

        record_with_default = defaultdict(lambda: None)
        self.assertFalse(evaluate("key == null", record_with_default))
        self.assertEqual(record_with_default, {})

    def test_missing_and_null(self) -> None:
        expectations = {
            "x == null": (False, True),
            "x != null": (True, False),
            "x == 1": (False, False),
            "x != 1": (True, True),
            "x in [null]": (False, True),
        }
        for expression, (missing, null) in expectations.items():
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, {}), missing)
                self.assertIs(evaluate(expression, {"x": None}), null)

        self.assertFalse(evaluate("x > null", {}))
        self.assertFalse(evaluate("x contains null", {}))

    def test_strict_equality(self) -> None:
        cases = [
            (True, "1", False),
            (False, "0", False),
            (True, "1.0", False),
            (1, "true", False),
            (0.0, "false", False),
            (True, "true", True),
            (False, "true", False),
            (1, "1.0", True),
            (1.0, "1", True),
            ("1", "1", False),
            ("1", "'1'", True),
            ([1], "1", False),
            ({"a": 1}, "1", False),
        ]
        for value, literal, equal in cases:
            with self.subTest(value=value, literal=literal):
                self.assertIs(evaluate(f"x == {literal}", {"x": value}), equal)
                self.assertIs(evaluate(f"x != {literal}", {"x": value}), not equal)

    def test_ordering(self) -> None:
        cases = [
            (2, "< 3.5", True),
            (3.5, "< 2", False),
            (1, "<= 1.0", True),
            (-1.1, "> -2", True),
            (0.5, ">= 1", False),
            ("alpha", "< 'beta'", True),
            ("beta", "> 'alpha'", True),
            ("beta", "<= 'beta'", True),
            ("alpha", ">= 'beta'", False),
        ]
        for value, comparison, expected in cases:
            with self.subTest(value=value, comparison=comparison):
                self.assertIs(evaluate(f"x {comparison}", {"x": value}), expected)

    def test_ordering_rejects_invalid_types(self) -> None:
        cases = [(True, "1"), (1, "false"), (None, "1"), (1, "null"),
                 ("1", "1"), (1, "'1'"), ([], "1"), ({}, "'a'")]
        for value, literal in cases:
            for operator in ("<", "<=", ">", ">="):
                with self.subTest(value=value, literal=literal, operator=operator):
                    with self.assertRaises(FilterEvaluationError) as caught:
                        evaluate(f"x {operator} {literal}", {"x": value})

                    self.assertIsInstance(caught.exception, FilterError)
                    self.assertTrue(caught.exception.message)

    def test_membership(self) -> None:
        self.assertFalse(evaluate("x in []", {"x": 1}))
        self.assertFalse(evaluate("x in [0, 1.0]", {"x": True}))
        self.assertFalse(evaluate("x in [true, false]", {"x": 1}))
        self.assertTrue(evaluate("x in [true, null, 'x', -2.0]", {"x": -2}))
        self.assertTrue(evaluate("x in ['a', 'b']", {"x": "b"}))

    def test_containment(self) -> None:
        self.assertTrue(evaluate("x contains 'bc'", {"x": "abcd"}))
        self.assertFalse(evaluate("x contains 'BC'", {"x": "abcd"}))
        self.assertTrue(evaluate("x contains ''", {"x": ""}))
        self.assertFalse(evaluate("x contains 1", {"x": [True]}))
        self.assertTrue(evaluate("x contains 1", {"x": [True, 1.0]}))
        self.assertTrue(evaluate("x contains null", {"x": (False, None)}))
        self.assertFalse(evaluate("x contains false", {"x": (0,)}))

    def test_containment_rejects_invalid_types(self) -> None:
        for value, literal in [("a", "1"), ("a", "null"), (1, "'a'"),
                               (False, "'a'"), (None, "null"), ({"a": 1}, "'a'")]:
            with self.subTest(value=value, literal=literal):
                with self.assertRaises(FilterEvaluationError):
                    evaluate(f"x contains {literal}", {"x": value})


class LogicTests(unittest.TestCase):
    def test_precedence_and_parentheses(self) -> None:
        record = {"x": 1}
        cases = {
            "x == 1 or x == 2 and x == 3": True,
            "(x == 1 or x == 2) and x == 3": False,
            "not x == 1 and x == 2": False,
            "not (x == 1 and x == 2)": True,
            "not not ((x == 1) or (x == 2 and x == 3))": True,
            "not not not x == 1": False,
        }
        for expression, expected in cases.items():
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, record), expected)

    def test_left_associative_parse(self) -> None:
        from p3_filter_dsl.parser import Comparison, Junction, parse

        for operator in ("and", "or"):
            with self.subTest(operator=operator):
                expression = parse(f"a == 1 {operator} b == 1 {operator} c == 1")
                self.assertIsInstance(expression, Junction)
                self.assertIsInstance(expression.left, Junction)
                self.assertIsInstance(expression.right, Comparison)

    def test_short_circuits_left_to_right(self) -> None:
        record = {"yes": True, "no": False, "bad": None}
        self.assertFalse(evaluate("yes == true and no == true and bad > 0", record))
        self.assertTrue(evaluate("no == true or yes == true or bad > 0", record))
        self.assertTrue(evaluate("not (no == true and bad > 0) or bad > 0", record))

        for expression in (
            "yes == true and bad > 0",
            "no == true or bad > 0",
            "bad > 0 and no == true",
            "bad > 0 or yes == true",
        ):
            with self.subTest(expression=expression):
                with self.assertRaises(FilterEvaluationError):
                    evaluate(expression, record)

    def test_long_and_deep_expressions(self) -> None:
        record = {"x": 1}
        count = 2000
        self.assertTrue(evaluate(" and ".join(["x == 1"] * count), record))
        self.assertTrue(evaluate("(" * count + "not " * count + "x == 1" + ")" * count, record))


class CompiledFilterTests(unittest.TestCase):
    def test_reuses_filter_for_records_and_iterables(self) -> None:
        compiled = compile_filter("age >= 18 and active == true")
        first = {"age": 18, "active": True}
        second = {"age": 30, "active": True}
        self.assertTrue(compiled.matches(first))
        self.assertFalse(compiled.matches({"age": 17, "active": True}))
        records = iter([first, {"age": 22, "active": False}, second, {}])
        matches = compiled.filter(records)
        self.assertIsInstance(matches, list)
        self.assertEqual(matches, [first, second])
        self.assertIs(matches[0], first)
        self.assertEqual(compiled.filter([]), [])
        self.assertTrue(compiled.matches(second))

    def test_compiled_filter_is_immutable(self) -> None:
        compiled = compile_filter("x in [1, 2]")
        with self.assertRaises(FrozenInstanceError):
            setattr(compiled, "_expression", None)
