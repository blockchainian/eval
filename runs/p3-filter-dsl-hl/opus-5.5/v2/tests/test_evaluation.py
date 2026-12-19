"""Evaluation semantics: field lookup, strict equality, ordering, in, contains, logic."""

import unittest
from collections import OrderedDict
from collections.abc import Iterator, Mapping
from types import MappingProxyType
from typing import Any

from filter_dsl import FilterError, FilterEvaluationError, evaluate


class Record(Mapping[str, Any]):
    """A non-dict Mapping, to check that lookup relies only on the Mapping protocol."""

    def __init__(self, **items: Any) -> None:
        self.items_ = items

    def __getitem__(self, key: str) -> Any:
        return self.items_[key]

    def __iter__(self) -> Iterator[str]:
        return iter(self.items_)

    def __len__(self) -> int:
        return len(self.items_)


class EvaluationTestCase(unittest.TestCase):
    def assert_results(self, record: Mapping[str, Any], cases: list[tuple[str, bool]]) -> None:
        for expression, expected in cases:
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, record), expected)

    def assert_evaluation_errors(self, record: Mapping[str, Any], expressions: list[str]) -> None:
        for expression in expressions:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterEvaluationError) as context:
                    evaluate(expression, record)
                self.assertIsInstance(context.exception, FilterError)
                self.assertTrue(context.exception.message)


class FieldResolutionTest(EvaluationTestCase):
    def test_nested_lookup(self) -> None:
        record = {
            "user": {"profile": {"age": 30, "name": "Ann"}, "tags": ["a"]},
            "proxy": MappingProxyType({"inner": Record(value=5)}),
            "ordered": OrderedDict(key="v"),
        }
        self.assert_results(
            record,
            [
                ("user.profile.age == 30", True),
                ("user.profile.name == 'Ann'", True),
                ("proxy.inner.value == 5", True),
                ("ordered.key == 'v'", True),
                ("user.profile == null", False),
                ("user.profile.age.years == 30", False),
                ("user.tags.a == 'a'", False),
                ("user.profile.missing == null", False),
                ("user.profile.missing != null", True),
            ],
        )

    def test_non_mapping_intermediates_are_missing(self) -> None:
        record = {"text": "abc", "number": 1, "items": [{"x": 1}], "none": None, "flag": True}
        for path in ["text.length", "number.x", "items.x", "none.x", "flag.x", "absent.x.y"]:
            with self.subTest(path=path):
                self.assert_results(
                    record,
                    [
                        (f"{path} == null", False),
                        (f"{path} != null", True),
                        (f"{path} == 1", False),
                        (f"{path} != 1", True),
                        (f"{path} < 1", False),
                        (f"{path} >= 'a'", False),
                        (f"{path} in [1, null]", False),
                        (f"{path} contains 'a'", False),
                    ],
                )

    def test_custom_mapping_record(self) -> None:
        self.assertTrue(evaluate("a.b == 2", Record(a=Record(b=2))))
        self.assertFalse(evaluate("a.c == 2", Record(a=Record(b=2))))


class MissingAndNullTest(EvaluationTestCase):
    def test_missing_field(self) -> None:
        self.assert_results(
            {},
            [
                ("x == null", False),
                ("x != null", True),
                ("x == 1", False),
                ("x != 1", True),
                ("x == 'a'", False),
                ("x != false", True),
                ("x < 1", False),
                ("x <= 'a'", False),
                ("x > null", False),
                ("x >= true", False),
                ("x in [null]", False),
                ("x in []", False),
                ("x contains 1", False),
                ("NOT x == null", True),
            ],
        )

    def test_present_null(self) -> None:
        self.assert_results(
            {"x": None},
            [
                ("x == null", True),
                ("x != null", False),
                ("x == 0", False),
                ("x == false", False),
                ("x == ''", False),
                ("x != 0", True),
                ("x in [null]", True),
                ("x in [0, false, '']", False),
            ],
        )


class StrictEqualityTest(EvaluationTestCase):
    def test_bool_never_equals_number(self) -> None:
        cases = [
            ({"x": True}, "x == 1", False),
            ({"x": True}, "x == 1.0", False),
            ({"x": False}, "x == 0", False),
            ({"x": False}, "x == 0.0", False),
            ({"x": 1}, "x == true", False),
            ({"x": 0}, "x == false", False),
            ({"x": 1.0}, "x == true", False),
            ({"x": True}, "x != 1", True),
            ({"x": False}, "x != 0", True),
            ({"x": True}, "x == true", True),
            ({"x": False}, "x == false", True),
            ({"x": True}, "x != false", True),
            ({"x": 1}, "x == 1.0", True),
            ({"x": 1.0}, "x == 1", True),
            ({"x": 0}, "x == -0.0", True),
            ({"x": 1}, "x != 1.0", False),
            ({"x": "1"}, "x == 1", False),
            ({"x": 1}, "x == '1'", False),
            ({"x": "a"}, "x == 'a'", True),
            ({"x": "a"}, "x == 'A'", False),
            ({"x": [1]}, "x == 1", False),
            ({"x": {"a": 1}}, "x != 1", True),
        ]
        for record, expression, expected in cases:
            with self.subTest(record=record, expression=expression):
                self.assertIs(evaluate(expression, record), expected)


class OrderingTest(EvaluationTestCase):
    def test_numeric_and_string_ordering(self) -> None:
        self.assert_results(
            {"n": 5, "f": 2.5, "s": "banana", "neg": -3},
            [
                ("n < 6", True),
                ("n < 5", False),
                ("n <= 5", True),
                ("n > 4.5", True),
                ("n >= 5.0", True),
                ("n > 5", False),
                ("f < 3", True),
                ("f >= 2.5", True),
                ("f > 2.5", False),
                ("neg < -2", True),
                ("neg >= -3.5", True),
                ("s > 'apple'", True),
                ("s < 'cherry'", True),
                ("s <= 'banana'", True),
                ("s >= 'bananas'", False),
                ("s < 'B'", False),
            ],
        )

    def test_invalid_operand_types(self) -> None:
        record = {"n": 5, "s": "a", "b": True, "none": None, "items": [1], "map": {"a": 1}}
        self.assert_evaluation_errors(
            record,
            [
                "n < 'a'",
                "s > 1",
                "n < true",
                "n >= null",
                "b > 0",
                "b < true",
                "b <= false",
                "none < 1",
                "none >= null",
                "s < null",
                "items > 0",
                "map <= 'a'",
            ],
        )


class MembershipTest(EvaluationTestCase):
    def test_in_uses_strict_equality(self) -> None:
        cases = [
            ({"x": 2}, "x in [1, 2, 3]", True),
            ({"x": 2}, "x in [2.0]", True),
            ({"x": 2.0}, "x in [2]", True),
            ({"x": 4}, "x in [1, 2, 3]", False),
            ({"x": "b"}, "x in ['a', 'b']", True),
            ({"x": "1"}, "x in [1]", False),
            ({"x": True}, "x in [1, 'true']", False),
            ({"x": True}, "x in [1, true]", True),
            ({"x": 1}, "x in [true]", False),
            ({"x": 0}, "x in [false, null]", False),
            ({"x": False}, "x in [0, false]", True),
            ({"x": None}, "x in [null]", True),
            ({"x": [1]}, "x in [1]", False),
        ]
        for record, expression, expected in cases:
            with self.subTest(record=record, expression=expression):
                self.assertIs(evaluate(expression, record), expected)


class ContainmentTest(EvaluationTestCase):
    def test_string_substring(self) -> None:
        self.assert_results(
            {"s": "hello world"},
            [
                ("s contains 'lo w'", True),
                ("s contains 'hello world'", True),
                ("s contains ''", True),
                ("s contains 'World'", False),
                ("s contains 'hello world!'", False),
            ],
        )

    def test_list_and_tuple_elements(self) -> None:
        cases = [
            ({"x": [1, 2]}, "x contains 2", True),
            ({"x": [1, 2]}, "x contains 2.0", True),
            ({"x": (1, 2)}, "x contains 1", True),
            ({"x": ("a", "b")}, "x contains 'b'", True),
            ({"x": ["ab"]}, "x contains 'a'", False),
            ({"x": [1, 2]}, "x contains 3", False),
            ({"x": []}, "x contains 1", False),
            ({"x": [True]}, "x contains 1", False),
            ({"x": [1]}, "x contains true", False),
            ({"x": [0]}, "x contains false", False),
            ({"x": [False]}, "x contains false", True),
            ({"x": [None]}, "x contains null", True),
            ({"x": [[1]]}, "x contains 1", False),
            ({"x": ["1"]}, "x contains 1", False),
        ]
        for record, expression, expected in cases:
            with self.subTest(record=record, expression=expression):
                self.assertIs(evaluate(expression, record), expected)

    def test_invalid_operand_types(self) -> None:
        record = {
            "s": "abc",
            "n": 1,
            "f": 1.5,
            "b": True,
            "none": None,
            "map": {"a": 1},
            "set": {1},
        }
        self.assert_evaluation_errors(
            record,
            [
                "s contains 1",
                "s contains 1.5",
                "s contains true",
                "s contains null",
                "n contains 1",
                "f contains 1",
                "b contains true",
                "none contains null",
                "map contains 'a'",
                "set contains 1",
            ],
        )


class BooleanLogicTest(EvaluationTestCase):
    def test_truth_tables(self) -> None:
        for left in (True, False):
            for right in (True, False):
                record = {"l": left, "r": right}
                with self.subTest(left=left, right=right):
                    self.assertIs(evaluate("l == true AND r == true", record), left and right)
                    self.assertIs(evaluate("l == true OR r == true", record), left or right)
                    self.assertIs(evaluate("NOT l == true", record), not left)

    def test_short_circuit_skips_right_hand_errors(self) -> None:
        record = {"n": 1, "s": "a"}
        self.assert_results(
            record,
            [
                ("n == 2 AND s > 1", False),
                ("n == 1 OR s > 1", True),
                ("missing == 1 AND n contains 1", False),
                ("NOT n == 2 OR s < null", True),
                ("n == 2 AND s > 1 AND n contains 1", False),
                ("n == 1 OR s > 1 OR n contains 1", True),
                ("(n == 2 AND s > 1) OR n == 1", True),
                ("n == 1 OR (s > 1 AND n contains 1)", True),
            ],
        )

    def test_evaluated_right_hand_errors_propagate(self) -> None:
        self.assert_evaluation_errors(
            {"n": 1, "s": "a"},
            [
                "n == 1 AND s > 1",
                "n == 2 OR s > 1",
                "s > 1 AND n == 2",
                "s > 1 OR n == 1",
                "NOT n contains 1",
            ],
        )


if __name__ == "__main__":
    unittest.main()
