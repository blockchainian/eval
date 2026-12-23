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


class LiteralTests(unittest.TestCase):
    def test_keywords_and_identifier_boundaries(self) -> None:
        expression = (
            " \t_true1 == TrUe aNd\r\nNoT android == FaLsE "
            "AnD indexes iN [NuLl] AND Orders CoNtAiNs 'x' oR other == 1"
        )
        record = {"_true1": True, "android": True, "indexes": None, "Orders": "xx"}
        self.assertTrue(evaluate(expression, record))

    def test_string_escapes(self) -> None:
        for literal in (r'''"\\\"\'\n\t"''', r"""'\\\"\'\n\t'"""):
            with self.subTest(literal=literal):
                self.assertTrue(evaluate(f"x == {literal}", {"x": "\\\"'\n\t"}))

    def test_numbers(self) -> None:
        for literal, number in [
            ("0", 0), ("42", 42), ("-7", -7), ("3.14", 3.14),
            ("-0.5", -0.5), ("9007199254740993", 9007199254740993),
        ]:
            with self.subTest(literal=literal):
                self.assertTrue(evaluate(f"x == {literal}", {"x": number}))


class SyntaxTests(unittest.TestCase):
    def assert_invalid(self, expression: str, offset: int) -> None:
        with self.assertRaises(FilterSyntaxError) as caught:
            compile_filter(expression)
        error = caught.exception
        self.assertIsInstance(error, FilterError)
        self.assertTrue(error.message)
        self.assertEqual(error.offset, offset)

    def test_lexical_offsets(self) -> None:
        for expression, offset in [
            ("x == 'abc", 9), ('x == "abc', 9), (r"x == 'a\q'", 7),
            ("x = 1", 2), ("x ! 1", 2), ("x == -", 5), ("x == 3.", 6),
            ("x == 'é' @", 9), ("x\v== 2", 1), ("é == 1", 0),
        ]:
            with self.subTest(expression=expression):
                self.assert_invalid(expression, offset)

    def test_grammar_offsets(self) -> None:
        for expression, offset in [
            ("", 0), (" \t\n", 3), ("()", 1), ("x.", 2), ("x", 1),
            ("x ==", 4), ("x == [1]", 5), ("x in 1", 5), ("x == y", 5),
            ("x contains []", 11), ("x in [1,]", 8), ("x in [1", 7),
            ("x in [1 2]", 8), ("(x == 1", 7), ("x == 1)", 6),
            ("x == 1 and", 10), ("x == 1 y", 7), ("x == 1 == 1", 7),
        ]:
            with self.subTest(expression=expression):
                self.assert_invalid(expression, offset)

    def test_reserved_path_segments(self) -> None:
        for keyword in "and Or NOT in Contains true false NULL".split():
            with self.subTest(keyword=keyword):
                self.assert_invalid(f"x.{keyword} == 1", 2)


class ComparisonTests(unittest.TestCase):
    def test_nested_mapping(self) -> None:
        record = UserDict({"user": {"profile": UserDict({"age": 21})}})
        self.assertTrue(evaluate("user.profile.age >= 18", record))

    def test_missing_paths(self) -> None:
        for record in [{}, {"user": {}}, {"user": None}, {"user": [1]}]:
            with self.subTest(record=record):
                self.assertTrue(evaluate("user.x != null", record))
                for predicate in ["== null", "< 1", "in [null]", "contains 1"]:
                    self.assertFalse(evaluate(f"user.x {predicate}", record))

    def test_strict_comparisons(self) -> None:
        for predicate, field, expected in [
            ("== null", None, True), ("!= null", None, False),
            ("!= 1", True, True), ("== 0", False, False),
            ("== 1.0", True, False), ("== true", 1, False),
            ("== 1.0", 1, True), ("== '1'", 1, False),
            ("< 2", 1.5, True), ("<= 2.0", 2, True),
            ("> 'a'", "aa", True), (">= 'b'", "a", False),
            ("in []", None, False), ("in [null, 1]", None, True),
            ("in [0, 1.0]", True, False), ("in [false, 1.0]", 1, True),
            ("contains 'bc'", "abcd", True), ("contains 'B'", "abc", False),
            ("contains 1", [True], False), ("contains false", (0,), False),
            ("contains null", [None], True), ("contains 1", (1.0,), True),
        ]:
            with self.subTest(predicate=predicate, field=field):
                self.assertIs(evaluate(f"x {predicate}", {"x": field}), expected)

    def test_invalid_operands(self) -> None:
        for predicate, field in [
            ("< 1", True), ("<= 1", None), ("> true", 1), (">= null", 0),
            ("< 1", "a"), ("> 'a'", 1), ("< 1", []), ("> 2", {}),
            ("contains 1", "123"), ("contains 'x'", None), ("contains 1", 1),
            ("contains 'x'", {}), ("contains true", False),
        ]:
            with self.subTest(predicate=predicate, field=field):
                with self.assertRaises(FilterEvaluationError) as caught:
                    evaluate(f"x {predicate}", {"x": field})
                self.assertIsInstance(caught.exception, FilterError)
                self.assertTrue(caught.exception.message)


class BooleanTests(unittest.TestCase):
    def test_precedence(self) -> None:
        record = {"x": 1}
        self.assertTrue(evaluate("x == 1 OR x == 2 AND x == 3", record))
        self.assertFalse(evaluate("NOT x == 2 AND x == 3", record))
        self.assertFalse(evaluate("((x == 1 OR x == 2) AND x == 3)", record))
        self.assertTrue(evaluate("NOT NOT x == 1", record))

    def test_left_to_right_short_circuit(self) -> None:
        record = {"x": 1, "bad": None}
        self.assertTrue(evaluate("x == 0 OR x == 1 OR bad < 1", record))
        self.assertFalse(evaluate("x == 1 AND x == 0 AND bad < 1", record))
        with self.assertRaises(FilterEvaluationError):
            evaluate("bad < 1 OR x == 1", record)
        with self.assertRaises(FilterEvaluationError):
            evaluate("bad < 1 AND x == 0", record)

    def test_deep_expressions(self) -> None:
        depth = 2000
        nested = "NOT (" * depth + "x == 1" + ")" * depth
        self.assertTrue(evaluate(nested, {"x": 1}))
        chain = " AND ".join(["x == 1"] * depth)
        self.assertTrue(evaluate(chain, {"x": 1}))


class CompiledFilterTests(unittest.TestCase):
    def test_reuse_and_iterable_order(self) -> None:
        compiled = compile_filter("x in [1, 2]")
        self.assertIsInstance(compiled, CompiledFilter)
        records = [{"x": 2}, {"x": True}, {"x": 1}]
        self.assertTrue(compiled.matches(records[0]))
        self.assertFalse(compiled.matches(records[1]))
        matches = compiled.filter(iter(records))
        self.assertEqual(matches, [records[0], records[2]])
        self.assertIs(matches[0], records[0])

    def test_immutable(self) -> None:
        compiled = compile_filter("x == 1")
        with self.assertRaises((AttributeError, TypeError)):
            setattr(compiled, "matches", None)
