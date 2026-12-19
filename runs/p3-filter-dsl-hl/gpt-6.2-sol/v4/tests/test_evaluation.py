import unittest
from collections import UserDict
from collections.abc import Iterator, Mapping
from types import MappingProxyType

from filter_dsl import FilterError, FilterEvaluationError, compile_filter, evaluate


class FieldTests(unittest.TestCase):
    def test_resolve_nested_mappings(self) -> None:
        record = MappingProxyType({"user": UserDict({"profile": {"age": 25}})})
        self.assertTrue(evaluate("user.profile.age == 25", record))

    def test_treat_non_mapping_intermediates_as_missing(self) -> None:
        for user in (None, 1, "profile", [{"age": 25}], {"profile": []}):
            with self.subTest(user=user):
                self.assertFalse(evaluate("user.profile.age == null", {"user": user}))
                self.assertTrue(evaluate("user.profile.age != null", {"user": user}))

    def test_missing_keys_and_null_have_distinct_semantics(self) -> None:
        for expression, missing, null in (
            ("user.age == null", False, True),
            ("user.age != null", True, False),
            ("user.age == 1", False, False),
            ("user.age != 1", True, True),
            ("user.age in [null]", False, True),
        ):
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, {"user": {}}), missing)
                self.assertIs(evaluate(expression, {"user": {"age": None}}), null)

    def test_missing_fields_skip_ordering_and_containment_type_errors(self) -> None:
        for expression in ("x < null", "x contains 0", "x in []"):
            with self.subTest(expression=expression):
                self.assertFalse(evaluate(expression, {}))


class ComparisonTests(unittest.TestCase):
    def assertEvaluationError(
        self, expression: str, record: Mapping[str, object]
    ) -> None:
        compiled = compile_filter(expression)
        with self.assertRaises(FilterEvaluationError) as caught:
            compiled.matches(record)

        error = caught.exception
        self.assertIsInstance(error, FilterError)
        self.assertIsInstance(error.message, str)
        self.assertTrue(error.message)

    def test_strict_equality_and_inequality(self) -> None:
        for value, literal, equal in (
            (True, "1", False),
            (True, "1.0", False),
            (False, "0", False),
            (False, "0.0", False),
            (1, "true", False),
            (0.0, "false", False),
            (True, "true", True),
            (False, "false", True),
            (1, "1.0", True),
            (1.0, "1", True),
            ("1", "1", False),
            ("apple", "'Apple'", False),
            (None, "null", True),
            ([], "null", False),
        ):
            with self.subTest(value=value, literal=literal):
                self.assertIs(evaluate(f"x == {literal}", {"x": value}), equal)
                self.assertIs(evaluate(f"x != {literal}", {"x": value}), not equal)

    def test_order_numbers_and_strings(self) -> None:
        for value, comparison, expected in (
            (1, "< 1.5", True),
            (1.0, "< 1", False),
            (-2, "<= -2.0", True),
            (-1, "<= -2.0", False),
            (2.5, "> 2", True),
            (2, "> 2.0", False),
            (2.0, ">= 2", True),
            (1, ">= 2", False),
            ("apple", "< 'banana'", True),
            ("apple", "<= 'apple'", True),
            ("banana", "> 'apple'", True),
            ("apple", ">= 'apple'", True),
            ("Apple", ">= 'apple'", False),
        ):
            with self.subTest(value=value, comparison=comparison):
                self.assertIs(evaluate(f"x {comparison}", {"x": value}), expected)

    def test_reject_ordering_with_invalid_types(self) -> None:
        for left, comparison in (
            (True, "< 2"),
            (True, "<= false"),
            (1, ">= false"),
            (None, "> 1"),
            (None, "<= null"),
            ("apple", "> 1"),
            (1, "< 'apple'"),
            ("apple", "< null"),
            ([], "> 1"),
            ({}, ">= 1"),
        ):
            with self.subTest(left=left, comparison=comparison):
                self.assertEvaluationError(f"x {comparison}", {"x": left})

    def test_membership_uses_strict_equality(self) -> None:
        for value, literals, expected in (
            (True, "[1, 1.0, false]", False),
            (False, "[0, 0.0, true]", False),
            (0, "[false]", False),
            (1.0, "[true]", False),
            (1, "[false, 1.0]", True),
            (True, "[0, true]", True),
            ("one", "['zero', 'one']", True),
            (None, "[]", False),
        ):
            with self.subTest(value=value, literals=literals):
                self.assertIs(evaluate(f"x in {literals}", {"x": value}), expected)

    def test_contain_substrings(self) -> None:
        for literal, expected in (("'ana'", True), ("''", True), ("'Ana'", False)):
            with self.subTest(literal=literal):
                self.assertIs(evaluate(f"x contains {literal}", {"x": "banana"}), expected)

    def test_contain_list_and_tuple_elements_with_strict_equality(self) -> None:
        for sequence in (list, tuple):
            for elements, literal, expected in (
                ([True], "1", False),
                ([1.0], "true", False),
                ([0], "false", False),
                ([0, 1.0], "1", True),
                ([None], "null", True),
                (["apple"], "'app'", False),
                (["apple"], "'apple'", True),
                ([], "null", False),
            ):
                with self.subTest(sequence=sequence, elements=elements, literal=literal):
                    self.assertIs(
                        evaluate(f"x contains {literal}", {"x": sequence(elements)}),
                        expected,
                    )

    def test_reject_containment_with_invalid_types(self) -> None:
        for field, literal in (
            ("one", "1"),
            ("one", "true"),
            ("one", "null"),
            (1, "'one'"),
            (True, "true"),
            (None, "null"),
            ({}, "'one'"),
            ({"one"}, "'one'"),
        ):
            with self.subTest(field=field, literal=literal):
                self.assertEvaluationError(f"x contains {literal}", {"x": field})


class BooleanTests(unittest.TestCase):
    def test_short_circuit_skips_invalid_operands(self) -> None:
        record = {"x": 1, "invalid": None}
        for expression, expected in (
            ("x == 0 and invalid > 0", False),
            ("x == 1 or invalid contains 'a'", True),
            ("x == 0 and invalid > 0 and invalid contains 'a'", False),
            ("x == 1 or invalid > 0 or invalid contains 'a'", True),
            ("x == 0 and invalid > 0 or x == 1", True),
            ("not (x == 1 or invalid > 0)", False),
        ):
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, record), expected)

    def test_needed_operands_raise_evaluation_errors(self) -> None:
        record = {"x": 1, "invalid": None}
        for expression in (
            "x == 1 and invalid > 0",
            "x == 0 or invalid contains 'a'",
            "invalid > 0 or x == 1",
            "invalid > 0 and x == 0",
            "not invalid > 0",
        ):
            with self.subTest(expression=expression):
                with self.assertRaises(FilterEvaluationError):
                    evaluate(expression, record)


class CompiledFilterTests(unittest.TestCase):
    def test_compile_once_and_match_distinct_records(self) -> None:
        compiled = compile_filter("x >= 2 and active == true")
        self.assertTrue(compiled.matches({"x": 2, "active": True}))
        self.assertFalse(compiled.matches({"x": 9, "active": 1}))
        self.assertFalse(compiled.matches({"x": 1, "active": True}))
        self.assertTrue(compiled.matches({"x": 2.5, "active": True}))

    def test_filter_single_pass_iterable_into_list_in_input_order(self) -> None:
        first = {"x": 5}
        second = MappingProxyType({"x": 2})
        records = [first, {"x": 0}, second, first]
        source: Iterator[Mapping[str, int]] = (record for record in records)
        compiled = compile_filter("x >= 2")

        result = compiled.filter(source)

        self.assertIsInstance(result, list)
        self.assertEqual(result, [first, second, first])
        self.assertIs(result[0], first)
        self.assertIs(result[1], second)
        self.assertEqual(compiled.filter(source), [])

    def test_compiled_filter_is_immutable(self) -> None:
        compiled = compile_filter("x == 1")
        with self.assertRaises((AttributeError, TypeError)):
            setattr(compiled, "matches", lambda record: False)

        self.assertTrue(compiled.matches({"x": 1}))
