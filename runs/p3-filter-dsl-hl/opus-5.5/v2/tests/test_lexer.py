"""Tests for the filter DSL lexer."""

import unittest

from filter_dsl.errors import FilterSyntaxError
from filter_dsl.lexer import tokenize
from filter_dsl.tokens import Token, TokenKind


def kinds(source: str) -> list[TokenKind]:
    return [token.kind for token in tokenize(source)]


class LexerTestCase(unittest.TestCase):
    def assertSingleToken(self, source: str, expected: Token) -> None:
        tokens = tokenize(source)
        self.assertEqual(tokens, [expected, Token(TokenKind.EOF, "", len(source))])

    def assertErrorAt(self, source: str, position: int) -> None:
        with self.assertRaises(FilterSyntaxError) as caught:
            tokenize(source)
        self.assertEqual(caught.exception.position, position)


class TestEndOfInput(LexerTestCase):
    def test_empty_source_yields_only_eof(self) -> None:
        self.assertEqual(tokenize(""), [Token(TokenKind.EOF, "", 0)])

    def test_eof_position_is_source_length_after_trailing_whitespace(self) -> None:
        tokens = tokenize("a  ")
        self.assertEqual(tokens[-1], Token(TokenKind.EOF, "", 3))


class TestWhitespace(LexerTestCase):
    def test_ascii_whitespace_is_skipped(self) -> None:
        tokens = tokenize(" \t\n\ra \t\n\r")
        self.assertEqual(
            tokens,
            [Token(TokenKind.IDENTIFIER, "a", 4), Token(TokenKind.EOF, "", 9)],
        )

    def test_whitespace_only_source_yields_only_eof(self) -> None:
        self.assertEqual(tokenize(" \t\n\r"), [Token(TokenKind.EOF, "", 4)])

    def test_non_ascii_whitespace_is_unexpected(self) -> None:
        self.assertErrorAt("a\u00a0b", 1)
        self.assertErrorAt("a\u3000b", 1)

    def test_form_feed_and_vertical_tab_are_unexpected(self) -> None:
        self.assertErrorAt("a\fb", 1)
        self.assertErrorAt("a\vb", 1)


class TestKeywords(LexerTestCase):
    def test_keywords_match_case_insensitively(self) -> None:
        cases = {
            "AND": TokenKind.AND,
            "and": TokenKind.AND,
            "AnD": TokenKind.AND,
            "OR": TokenKind.OR,
            "or": TokenKind.OR,
            "NOT": TokenKind.NOT,
            "nOt": TokenKind.NOT,
            "IN": TokenKind.IN,
            "in": TokenKind.IN,
            "CONTAINS": TokenKind.CONTAINS,
            "contains": TokenKind.CONTAINS,
            "Contains": TokenKind.CONTAINS,
        }
        for text, kind in cases.items():
            with self.subTest(text=text):
                self.assertSingleToken(text, Token(kind, text, 0))

    def test_boolean_and_null_keywords_carry_values(self) -> None:
        cases = [
            ("true", TokenKind.TRUE, True),
            ("TRUE", TokenKind.TRUE, True),
            ("True", TokenKind.TRUE, True),
            ("false", TokenKind.FALSE, False),
            ("FALSE", TokenKind.FALSE, False),
            ("null", TokenKind.NULL, None),
            ("NULL", TokenKind.NULL, None),
            ("Null", TokenKind.NULL, None),
        ]
        for text, kind, value in cases:
            with self.subTest(text=text):
                self.assertSingleToken(text, Token(kind, text, 0, value))

    def test_keyword_value_types_are_exact(self) -> None:
        self.assertIs(tokenize("TRUE")[0].value, True)
        self.assertIs(tokenize("False")[0].value, False)
        self.assertIsNone(tokenize("NULL")[0].value)

    def test_keyword_prefix_or_suffix_is_identifier(self) -> None:
        for text in ["trueish", "nullable", "android", "order", "notes", "inside", "contains_x", "_and", "and1"]:
            with self.subTest(text=text):
                self.assertSingleToken(text, Token(TokenKind.IDENTIFIER, text, 0))

    def test_keywords_between_comparisons(self) -> None:
        self.assertEqual(
            kinds("NOT a == 1 and b in [] OR c contains 'x'"),
            [
                TokenKind.NOT,
                TokenKind.IDENTIFIER,
                TokenKind.EQ,
                TokenKind.NUMBER,
                TokenKind.AND,
                TokenKind.IDENTIFIER,
                TokenKind.IN,
                TokenKind.LBRACKET,
                TokenKind.RBRACKET,
                TokenKind.OR,
                TokenKind.IDENTIFIER,
                TokenKind.CONTAINS,
                TokenKind.STRING,
                TokenKind.EOF,
            ],
        )


class TestIdentifiers(LexerTestCase):
    def test_identifier_shapes(self) -> None:
        for text in ["a", "_", "_private", "user_id", "Field9", "A_b_C_0"]:
            with self.subTest(text=text):
                self.assertSingleToken(text, Token(TokenKind.IDENTIFIER, text, 0))

    def test_dotted_path_tokens(self) -> None:
        self.assertEqual(
            tokenize("user.profile.age"),
            [
                Token(TokenKind.IDENTIFIER, "user", 0),
                Token(TokenKind.DOT, ".", 4),
                Token(TokenKind.IDENTIFIER, "profile", 5),
                Token(TokenKind.DOT, ".", 12),
                Token(TokenKind.IDENTIFIER, "age", 13),
                Token(TokenKind.EOF, "", 16),
            ],
        )

    def test_non_ascii_letter_is_unexpected(self) -> None:
        self.assertErrorAt("é", 0)
        self.assertErrorAt("café", 3)
        self.assertErrorAt("名前", 0)

    def test_non_ascii_digit_is_unexpected(self) -> None:
        self.assertErrorAt("a\u0663", 1)
        self.assertErrorAt("\u0663", 0)
        self.assertErrorAt("x\u00b2", 1)


class TestStrings(LexerTestCase):
    def test_double_quoted_string(self) -> None:
        self.assertSingleToken('"hello"', Token(TokenKind.STRING, '"hello"', 0, "hello"))

    def test_single_quoted_string(self) -> None:
        self.assertSingleToken("'hello'", Token(TokenKind.STRING, "'hello'", 0, "hello"))

    def test_empty_strings(self) -> None:
        self.assertSingleToken('""', Token(TokenKind.STRING, '""', 0, ""))
        self.assertSingleToken("''", Token(TokenKind.STRING, "''", 0, ""))

    def test_all_escapes_in_double_quotes(self) -> None:
        source = r'"a\\b\"c\'d\ne\tf"'
        self.assertSingleToken(source, Token(TokenKind.STRING, source, 0, "a\\b\"c'd\ne\tf"))

    def test_all_escapes_in_single_quotes(self) -> None:
        source = r"'a\\b\"c\'d\ne\tf'"
        self.assertSingleToken(source, Token(TokenKind.STRING, source, 0, "a\\b\"c'd\ne\tf"))

    def test_other_quote_needs_no_escape(self) -> None:
        self.assertSingleToken("\"it's\"", Token(TokenKind.STRING, "\"it's\"", 0, "it's"))
        self.assertSingleToken("'say \"hi\"'", Token(TokenKind.STRING, "'say \"hi\"'", 0, 'say "hi"'))

    def test_escaped_backslash_before_closing_quote(self) -> None:
        source = r'"a\\"'
        self.assertSingleToken(source, Token(TokenKind.STRING, source, 0, "a\\"))

    def test_string_keeps_inner_whitespace_and_non_ascii(self) -> None:
        source = '" café \t名 "'
        self.assertSingleToken(source, Token(TokenKind.STRING, source, 0, " café \t名 "))

    def test_keyword_text_inside_string_stays_string(self) -> None:
        self.assertSingleToken('"AND"', Token(TokenKind.STRING, '"AND"', 0, "AND"))

    def test_string_position_after_other_tokens(self) -> None:
        tokens = tokenize("name == 'bob'")
        self.assertEqual(tokens[2], Token(TokenKind.STRING, "'bob'", 8, "bob"))
        self.assertEqual(tokens[3], Token(TokenKind.EOF, "", 13))


class TestNumbers(LexerTestCase):
    def test_integers(self) -> None:
        for text, value in [("0", 0), ("42", 42), ("007", 7), ("-7", -7), ("-0", 0)]:
            with self.subTest(text=text):
                tokens = tokenize(text)
                self.assertEqual(tokens[0], Token(TokenKind.NUMBER, text, 0, value))
                self.assertIs(type(tokens[0].value), int)

    def test_floats(self) -> None:
        for text, value in [("3.14", 3.14), ("-0.5", -0.5), ("0.0", 0.0), ("10.250", 10.25)]:
            with self.subTest(text=text):
                tokens = tokenize(text)
                self.assertEqual(tokens[0], Token(TokenKind.NUMBER, text, 0, value))
                self.assertIs(type(tokens[0].value), float)

    def test_negative_zero_is_int_zero(self) -> None:
        value = tokenize("-0")[0].value
        self.assertEqual(value, 0)
        self.assertIs(type(value), int)

    def test_number_followed_by_letters_splits_into_tokens(self) -> None:
        self.assertEqual(
            tokenize("12abc"),
            [
                Token(TokenKind.NUMBER, "12", 0, 12),
                Token(TokenKind.IDENTIFIER, "abc", 2),
                Token(TokenKind.EOF, "", 5),
            ],
        )

    def test_float_followed_by_dot_and_digits(self) -> None:
        self.assertEqual(
            kinds("1.2.3"),
            [TokenKind.NUMBER, TokenKind.DOT, TokenKind.NUMBER, TokenKind.EOF],
        )

    def test_number_after_operator(self) -> None:
        self.assertEqual(
            tokenize("age>=-3"),
            [
                Token(TokenKind.IDENTIFIER, "age", 0),
                Token(TokenKind.GE, ">=", 3),
                Token(TokenKind.NUMBER, "-3", 5, -3),
                Token(TokenKind.EOF, "", 7),
            ],
        )

    def test_number_inside_list(self) -> None:
        self.assertEqual(
            tokenize("[1,-2.5]"),
            [
                Token(TokenKind.LBRACKET, "[", 0),
                Token(TokenKind.NUMBER, "1", 1, 1),
                Token(TokenKind.COMMA, ",", 2),
                Token(TokenKind.NUMBER, "-2.5", 3, -2.5),
                Token(TokenKind.RBRACKET, "]", 7),
                Token(TokenKind.EOF, "", 8),
            ],
        )


class TestOperators(LexerTestCase):
    def test_each_operator_and_punctuation(self) -> None:
        cases = {
            "(": TokenKind.LPAREN,
            ")": TokenKind.RPAREN,
            "[": TokenKind.LBRACKET,
            "]": TokenKind.RBRACKET,
            ",": TokenKind.COMMA,
            ".": TokenKind.DOT,
            "==": TokenKind.EQ,
            "!=": TokenKind.NE,
            "<=": TokenKind.LE,
            ">=": TokenKind.GE,
            "<": TokenKind.LT,
            ">": TokenKind.GT,
        }
        for text, kind in cases.items():
            with self.subTest(text=text):
                self.assertSingleToken(text, Token(kind, text, 0))

    def test_adjacent_operators_without_spaces(self) -> None:
        self.assertEqual(
            tokenize("(a<b)"),
            [
                Token(TokenKind.LPAREN, "(", 0),
                Token(TokenKind.IDENTIFIER, "a", 1),
                Token(TokenKind.LT, "<", 2),
                Token(TokenKind.IDENTIFIER, "b", 3),
                Token(TokenKind.RPAREN, ")", 4),
                Token(TokenKind.EOF, "", 5),
            ],
        )

    def test_longest_match_for_two_char_operators(self) -> None:
        self.assertEqual(
            kinds("<=<>=> ==!="),
            [TokenKind.LE, TokenKind.LT, TokenKind.GE, TokenKind.GT, TokenKind.EQ, TokenKind.NE, TokenKind.EOF],
        )

    def test_spaced_equals_is_not_merged(self) -> None:
        self.assertErrorAt("a = = 1", 2)


class TestErrorPositions(LexerTestCase):
    def test_errors_are_filter_syntax_errors_with_message(self) -> None:
        with self.assertRaises(FilterSyntaxError) as caught:
            tokenize("@")
        self.assertTrue(caught.exception.message)

    def test_lone_equals(self) -> None:
        self.assertErrorAt("=", 0)
        self.assertErrorAt("a = 1", 2)
        self.assertErrorAt("a =", 2)

    def test_lone_bang(self) -> None:
        self.assertErrorAt("!", 0)
        self.assertErrorAt("a ! 1", 2)
        self.assertErrorAt("a !< 1", 2)

    def test_unterminated_string_points_at_open_quote(self) -> None:
        self.assertErrorAt('"abc', 0)
        self.assertErrorAt("x == 'abc", 5)
        self.assertErrorAt("'abc\"", 0)
        self.assertErrorAt('"', 0)

    def test_escaped_closing_quote_leaves_string_unterminated(self) -> None:
        self.assertErrorAt(r'a == "abc\"', 5)

    def test_trailing_backslash_is_unterminated_string(self) -> None:
        self.assertErrorAt('"abc\\', 0)
        self.assertErrorAt("x == '\\", 5)

    def test_invalid_escape_points_at_backslash(self) -> None:
        self.assertErrorAt(r'"a\x"', 2)
        self.assertErrorAt(r"x == 'ab\r'", 8)
        self.assertErrorAt(r'"\0"', 1)
        self.assertErrorAt(r'"\u0041"', 1)

    def test_lone_minus(self) -> None:
        self.assertErrorAt("-", 0)
        self.assertErrorAt("a == -", 5)
        self.assertErrorAt("a == -x", 5)
        self.assertErrorAt("- 1", 0)
        self.assertErrorAt("-.5", 0)

    def test_trailing_dot(self) -> None:
        self.assertErrorAt("3.", 1)
        self.assertErrorAt("a == 3.x", 6)
        self.assertErrorAt("-12. ", 3)
        self.assertErrorAt("1..2", 1)

    def test_unexpected_characters(self) -> None:
        cases = [("@", 0), ("a == #", 5), ("a & b", 2), ("a | b", 2), ("a == 1;", 6), ("{", 0), ("a+1", 1)]
        for source, position in cases:
            with self.subTest(source=source):
                self.assertErrorAt(source, position)

    def test_first_error_wins(self) -> None:
        self.assertErrorAt("@ =", 0)
        self.assertErrorAt(r'"\x', 1)


if __name__ == "__main__":
    unittest.main()
