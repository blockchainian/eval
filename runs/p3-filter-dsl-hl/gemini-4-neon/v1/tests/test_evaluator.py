from __future__ import annotations

from collections.abc import Iterator, Mapping
from types import MappingProxyType
import unittest
from typing import Any

from filter_dsl import FilterError, FilterEvaluationError, evaluate


class _CustomMapping(Mapping[str, Any]):
    def __init__(self, data: dict[str, Any]) -> None:
        self._data = data

    def __getitem__(self, key: str) -> Any:
        return self._data[key]

    def __iter__(self) -> Iterator[str]:
        return iter(self._data)

    def __len__(self) -> int:
        return len(self._data)


class TestFieldResolution(unittest.TestCase):
    def test_nested_mapping_lookup(self) -> None:
        record = _CustomMapping(
            {
                "user": MappingProxyType(
                    {
                        "profile": {"age": 30, "name": "Alice"},
                    }
                )
            }
        )
        self.assertTrue(evaluate("user.profile.age == 30", record))
        self.assertTrue(evaluate('user.profile.name == "Alice"', record))
        self.assertFalse(evaluate("user.profile.missing == 1", record))

    def test_non_mapping_intermediate_treated_as_missing(self) -> None:
        for intermediate in (None, 42, "text", [1, 2], True):
            record = {"user": intermediate}
            self.assertFalse(evaluate("user.name == null", record))
            self.assertTrue(evaluate("user.name != null", record))
            self.assertFalse(evaluate("user.name < 10", record))
            self.assertFalse(evaluate("user.name in [null]", record))
            self.assertFalse(evaluate('user.name contains "a"', record))


class TestStrictEquality(unittest.TestCase):
    def test_missing_vs_present_none(self) -> None:
        missing_record: dict[str, Any] = {}
        none_record: dict[str, Any] = {"x": None}

        self.assertFalse(evaluate("x == null", missing_record))
        self.assertTrue(evaluate("x != null", missing_record))
        self.assertFalse(evaluate("x == 1", missing_record))
        self.assertTrue(evaluate("x != 1", missing_record))

        self.assertTrue(evaluate("x == null", none_record))
        self.assertFalse(evaluate("x != null", none_record))
        self.assertFalse(evaluate("x == false", none_record))
        self.assertTrue(evaluate("x != false", none_record))

    def test_bool_never_equals_int_or_float(self) -> None:
        self.assertFalse(evaluate("x == 1", {"x": True}))
        self.assertFalse(evaluate("x == 1.0", {"x": True}))
        self.assertFalse(evaluate("x == 0", {"x": False}))
        self.assertFalse(evaluate("x == 0.0", {"x": False}))

        self.assertTrue(evaluate("x != 1", {"x": True}))
        self.assertTrue(evaluate("x != 0", {"x": False}))

        self.assertFalse(evaluate("x == true", {"x": 1}))
        self.assertFalse(evaluate("x == true", {"x": 1.0}))
        self.assertFalse(evaluate("x == false", {"x": 0}))
        self.assertFalse(evaluate("x == false", {"x": 0.0}))

        self.assertTrue(evaluate("x == true", {"x": True}))
        self.assertTrue(evaluate("x == false", {"x": False}))
        self.assertFalse(evaluate("x == false", {"x": True}))

    def test_numeric_int_float_equality_preserved(self) -> None:
        self.assertTrue(evaluate("x == 1.0", {"x": 1}))
        self.assertTrue(evaluate("x == 1", {"x": 1.0}))
        self.assertFalse(evaluate("x != 1.0", {"x": 1}))
        self.assertTrue(evaluate("x == 0.0", {"x": -0}))
        self.assertFalse(evaluate('x == "1"', {"x": 1}))


class TestOrderingComparisons(unittest.TestCase):
    def test_numeric_ordering(self) -> None:
        self.assertTrue(evaluate("x < 10", {"x": 5}))
        self.assertTrue(evaluate("x <= 5.0", {"x": 5}))
        self.assertTrue(evaluate("x > -1.5", {"x": -1}))
        self.assertTrue(evaluate("x >= 3.14", {"x": 3.14}))
        self.assertFalse(evaluate("x > 5.0", {"x": 5}))

    def test_string_ordering(self) -> None:
        self.assertTrue(evaluate('x < "banana"', {"x": "apple"}))
        self.assertTrue(evaluate('x <= "apple"', {"x": "apple"}))
        self.assertTrue(evaluate('x > "apple"', {"x": "banana"}))
        self.assertTrue(evaluate('x >= "banana"', {"x": "banana"}))

    def test_missing_field_ordering_is_false(self) -> None:
        for op in ("<", "<=", ">", ">="):
            self.assertFalse(evaluate(f"missing {op} 10", {}))
            self.assertFalse(evaluate(f"missing {op} null", {}))
            self.assertFalse(evaluate(f"missing {op} true", {}))

    def test_invalid_ordering_types_raise_evaluation_error(self) -> None:
        invalid_cases: list[tuple[str, dict[str, Any]]] = [
            ("x < 2", {"x": True}),
            ("x < true", {"x": True}),
            ("x < true", {"x": 0}),
            ("x <= 1", {"x": None}),
            ("x < null", {"x": None}),
            ("x > null", {"x": 1}),
            ('x < "10"', {"x": 5}),
            ("x < 10", {"x": "5"}),
            ("x < 10", {"x": [1]}),
            ("x >= 1", {"x": {"a": 1}}),
        ]
        for expr, record in invalid_cases:
            with self.subTest(expr=expr, record=record):
                with self.assertRaises(FilterEvaluationError) as ctx:
                    evaluate(expr, record)
                self.assertIsInstance(ctx.exception, FilterError)


class TestMembershipIn(unittest.TestCase):
    def test_in_with_strict_equality(self) -> None:
        self.assertFalse(evaluate("x in []", {"x": 1}))
        self.assertFalse(evaluate("x in [null]", {}))
        self.assertTrue(evaluate("x in [1.0, 2]", {"x": 1}))
        self.assertFalse(evaluate("x in [1, 1.0]", {"x": True}))
        self.assertFalse(evaluate("x in [true, false]", {"x": 1}))
        self.assertTrue(evaluate("x in [true, false]", {"x": True}))
        self.assertTrue(evaluate("x in [null, 1]", {"x": None}))
        self.assertFalse(evaluate("x in [false, 0]", {"x": None}))


class TestContainmentContains(unittest.TestCase):
    def test_contains_on_missing_field_is_false(self) -> None:
        self.assertFalse(evaluate('x contains "a"', {}))
        self.assertFalse(evaluate("x contains 1", {}))

    def test_contains_on_string(self) -> None:
        self.assertTrue(evaluate('msg contains "world"', {"msg": "hello world"}))
        self.assertFalse(evaluate('msg contains "World"', {"msg": "hello world"}))
        self.assertTrue(evaluate('msg contains ""', {"msg": "abc"}))

    def test_contains_on_string_with_non_string_raises(self) -> None:
        for rhs in ("1", "1.5", "true", "null"):
            with self.subTest(rhs=rhs):
                with self.assertRaises(FilterEvaluationError):
                    evaluate(f"msg contains {rhs}", {"msg": "123"})

    def test_contains_on_list_and_tuple_with_strict_equality(self) -> None:
        self.assertTrue(evaluate("tags contains 1.0", {"tags": [1, 2]}))
        self.assertFalse(evaluate("tags contains true", {"tags": [1, 2]}))
        self.assertFalse(evaluate("tags contains 1", {"tags": (True, False)}))
        self.assertTrue(evaluate("tags contains true", {"tags": (True, False)}))
        self.assertTrue(evaluate("tags contains null", {"tags": [None, "a"]}))
        self.assertFalse(evaluate("tags contains null", {"tags": [False, 0]}))

    def test_contains_on_invalid_field_types_raises(self) -> None:
        for value in (123, 3.14, True, None, {"a": 1}, {1, 2}):
            with self.subTest(value=value):
                with self.assertRaises(FilterEvaluationError):
                    evaluate('x contains "a"', {"x": value})


class TestBooleanLogicAndShortCircuit(unittest.TestCase):
    def test_not_and_precedence_evaluation(self) -> None:
        record = {"a": 1, "b": 2, "c": 3}
        self.assertTrue(evaluate("a == 1 OR b == 99 AND c == 99", record))
        self.assertFalse(evaluate("(a == 1 OR b == 99) AND c == 99", record))
        self.assertTrue(evaluate("NOT NOT a == 1", record))
        self.assertFalse(evaluate("NOT a == 1", record))

    def test_and_short_circuits_evaluation_error(self) -> None:
        record = {"flag": False, "bad": "not_a_number"}
        self.assertFalse(evaluate("flag == true AND bad > 10", record))

        with self.assertRaises(FilterEvaluationError):
            evaluate("flag == false AND bad > 10", record)

    def test_or_short_circuits_evaluation_error(self) -> None:
        record = {"flag": True, "bad": None}
        self.assertTrue(evaluate('flag == true OR bad contains "x"', record))

        with self.assertRaises(FilterEvaluationError):
            evaluate('flag == false OR bad contains "x"', record)

    def test_chained_short_circuit_left_to_right(self) -> None:
        record = {"a": 1, "b": 2, "bad": True}
        self.assertFalse(evaluate("a == 1 AND b == 99 AND bad > 0", record))
        self.assertTrue(evaluate("a == 99 OR b == 2 OR bad > 0", record))


if __name__ == "__main__":
    unittest.main()
