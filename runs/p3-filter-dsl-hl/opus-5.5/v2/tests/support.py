"""Shared assertions for the filter DSL test suites."""

import unittest

from filter_dsl import FilterError, FilterSyntaxError, compile_filter


class FilterTestCase(unittest.TestCase):
    def assert_syntax_errors(self, cases: list[tuple[str, int]]) -> None:
        """Assert each expression fails to compile with a syntax error at the given offset."""
        for expression, position in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as context:
                    compile_filter(expression)
                self.assertIsInstance(context.exception, FilterError)
                self.assertEqual(context.exception.position, position)
                self.assertTrue(context.exception.message)
