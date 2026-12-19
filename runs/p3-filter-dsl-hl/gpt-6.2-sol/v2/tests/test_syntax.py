import unittest

from filter_dsl import FilterError, FilterSyntaxError, compile_filter, evaluate


class LiteralSyntaxTests(unittest.TestCase):
    def test_case_insensitive_keywords_and_ascii_whitespace(self) -> None:
        expression = " \t\r\n nOt (flag == fAlSe Or value In [NuLl]) aNd text CoNtAiNs 'a'"
        self.assertTrue(evaluate(expression, {"flag": True, "value": 1, "text": "cat"}))
        self.assertTrue(evaluate("value == TrUe", {"value": True}))
        self.assertTrue(evaluate("_and2.Notable == 7", {"_and2": {"Notable": 7}}))

    def test_strings_accept_both_quote_styles_and_all_escapes(self) -> None:
        value = "\\\"'\n\t"
        for expression in (r"""x == "\\\"\'\n\t" """, r"""x == '\\\"\'\n\t' """):
            with self.subTest(expression=expression):
                self.assertTrue(evaluate(expression, {"x": value}))

        self.assertTrue(evaluate("""x == 'a"b'""", {"x": 'a"b'}))
        self.assertTrue(evaluate('''x == "a'b"''', {"x": "a'b"}))
        self.assertTrue(evaluate("x == ''", {"x": ""}))

    def test_integer_and_float_literals(self) -> None:
        cases = (
            ("0", 0),
            ("42", 42),
            ("-7", -7),
            ("3.14", 3.14),
            ("-0.5", -0.5),
            ("001", 1),
            ("-0", 0),
            ("9007199254740993", 9007199254740993),
            ("1" + "0" * 5000, 10**5000),
        )
        for literal, value in cases:
            with self.subTest(literal=literal[:20], length=len(literal)):
                self.assertTrue(evaluate(f"x == {literal}", {"x": value}))

    def test_lexical_errors_report_character_offsets(self) -> None:
        cases = (
            ("x == 'abc", 9),
            ('x == "é', 7),
            (r"""x == "é\q" """, 7),
            ("x = 1", 2),
            ("x ! 1", 2),
            ("x == -", 5),
            ("x == - 1", 5),
            ("x == 3.", 6),
            ("x == -3.a", 7),
            ("x == @", 5),
            ("x == +1", 5),
            ("x == ١", 5),
            ("x == 1\v", 6),
            ("x == 1\u00a0", 6),
            ("é == 1", 0),
            ("x == 'é' OR @", 12),
        )
        for expression, offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as caught:
                    compile_filter(expression)
                self.assertIsInstance(caught.exception, FilterError)
                self.assertEqual(caught.exception.offset, offset)
                self.assertTrue(caught.exception.message)


class GrammarTests(unittest.TestCase):
    def test_precedence_parentheses_and_chained_negation(self) -> None:
        record = {"a": True, "b": False, "c": False}
        cases = (
            ("a == true OR b == true AND c == true", True),
            ("(a == true OR b == true) AND c == true", False),
            ("NOT a == true AND b == true", False),
            ("NOT (a == true AND b == true)", True),
            ("NOT b == true OR a == false", True),
            ("NOT (b == true OR (a == false OR c == true))", True),
            ("NOT NOT a == true", True),
            ("NOT NOT NOT a == true", False),
        )
        for expression, expected in cases:
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, record), expected)

    def test_dotted_paths_and_list_grammar(self) -> None:
        record = {"user": {"profile": {"age": 7}}}
        cases = (
            ("user.profile.age IN []", False),
            ("user . profile . age IN [7]", True),
            ("user.profile.age IN [null, true, '7', 7.0, -9]", True),
        )
        for expression, expected in cases:
            with self.subTest(expression=expression):
                self.assertIs(evaluate(expression, record), expected)

    def test_deep_groups_and_long_boolean_chains(self) -> None:
        depth = 2000
        expression = "(" * depth + "NOT " * depth + "a == true" + ")" * depth
        chain = " AND ".join([expression] + ["a == true"] * depth)
        self.assertTrue(evaluate(chain, {"a": True}))
        self.assertFalse(evaluate(chain + " AND a == false", {"a": True}))

    def test_reserved_words_cannot_appear_in_field_paths(self) -> None:
        for keyword in ("AnD", "Or", "NoT", "IN", "CoNtAiNs", "TrUe", "FaLsE", "NuLl"):
            with self.subTest(keyword=keyword):
                with self.assertRaises(FilterSyntaxError) as caught:
                    compile_filter(f"user.{keyword} == 1")
                self.assertEqual(caught.exception.offset, 5)

    def test_grammar_errors_report_offending_token_or_eof(self) -> None:
        cases = (
            ("", 0),
            (" \t\r\n", 4),
            ("== 1", 0),
            ("x", 1),
            ("x == ", 5),
            ("x == [1]", 5),
            ("x in 1", 5),
            ("x in [1,]", 8),
            ("x in [[1]]", 6),
            ("x in [1 2]", 8),
            ("(x == 1", 7),
            ("x in [1", 7),
            ("x == 1)", 6),
            ("x == 1 extra", 7),
            ("x == 1 AND ", 11),
            ("x == 1 OR )", 10),
            ("x. == 1", 3),
            ("x == y", 5),
            ("true == true", 0),
        )
        for expression, offset in cases:
            with self.subTest(expression=expression):
                with self.assertRaises(FilterSyntaxError) as caught:
                    evaluate(expression, {})
                self.assertEqual(caught.exception.offset, offset)
