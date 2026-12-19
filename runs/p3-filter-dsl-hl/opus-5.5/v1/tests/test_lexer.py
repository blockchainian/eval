"""Tests for the filter DSL tokenizer."""

import unittest

from filter_dsl import FilterError, FilterSyntaxError, Token, TokenKind, tokenize


def kinds(source: str) -> list[TokenKind]:
    return [token.kind for token in tokenize(source)]


def single(source: str) -> Token:
    tokens = tokenize(source)
    assert len(tokens) == 2, tokens
    assert tokens[1].kind is TokenKind.EOF, tokens
    return tokens[0]


class SyntaxErrorAssertions(unittest.TestCase):
    def assert_error_at(self, source: str, position: int) -> FilterSyntaxError:
        with self.assertRaises(FilterSyntaxError) as context:
            tokenize(source)

        error = context.exception
        self.assertEqual(error.position, position, f"source={source!r}: {error.message}")
        self.assertIsInstance(error.message, str)
        self.assertTrue(error.message)
        return error


class TestEndOfInput(unittest.TestCase):
    def test_empty_source_yields_only_eof_at_zero(self) -> None:
        self.assertEqual(tokenize(""), [Token(TokenKind.EOF, 0)])

    def test_eof_position_is_source_length(self) -> None:
        for source in ("a", "a == 1", "  x  ", "'abc'", "a.b.c in [1, 2]"):
            with self.subTest(source=source):
                tokens = tokenize(source)
                self.assertIs(tokens[-1].kind, TokenKind.EOF)
                self.assertEqual(tokens[-1].position, len(source))
                self.assertIsNone(tokens[-1].value)

    def test_eof_appears_exactly_once(self) -> None:
        self.assertEqual(kinds("a b c").count(TokenKind.EOF), 1)


class TestWhitespace(unittest.TestCase):
    def test_whitespace_only_yields_eof_at_length(self) -> None:
        for source in (" ", "\t", "\n", "\r", " \t\r\n "):
            with self.subTest(source=source):
                self.assertEqual(tokenize(source), [Token(TokenKind.EOF, len(source))])

    def test_whitespace_separates_tokens_and_is_skipped(self) -> None:
        tokens = tokenize(" a\t==\n1\r")

        self.assertEqual(
            [(token.kind, token.position) for token in tokens],
            [
                (TokenKind.IDENTIFIER, 1),
                (TokenKind.EQ, 3),
                (TokenKind.NUMBER, 6),
                (TokenKind.EOF, 8),
            ],
        )

    def test_tokens_without_whitespace(self) -> None:
        self.assertEqual(
            kinds("a.b==1"),
            [
                TokenKind.IDENTIFIER,
                TokenKind.DOT,
                TokenKind.IDENTIFIER,
                TokenKind.EQ,
                TokenKind.NUMBER,
                TokenKind.EOF,
            ],
        )

    def test_non_listed_whitespace_is_unexpected(self) -> None:
        for char in ("\f", "\v", "\u00a0"):
            with self.subTest(char=char):
                with self.assertRaises(FilterSyntaxError) as context:
                    tokenize("a " + char)
                self.assertEqual(context.exception.position, 2)


class TestKeywords(unittest.TestCase):
    CASES: dict[str, TokenKind] = {
        "and": TokenKind.AND,
        "or": TokenKind.OR,
        "not": TokenKind.NOT,
        "in": TokenKind.IN,
        "contains": TokenKind.CONTAINS,
        "true": TokenKind.TRUE,
        "false": TokenKind.FALSE,
        "null": TokenKind.NULL,
    }

    def test_keywords_match_case_insensitively(self) -> None:
        for word, kind in self.CASES.items():
            for spelling in (word, word.upper(), word.capitalize(), word.swapcase().capitalize().swapcase()):
                with self.subTest(spelling=spelling):
                    self.assertIs(single(spelling).kind, kind)

    def test_mixed_case_examples(self) -> None:
        for spelling, kind in (
            ("And", TokenKind.AND),
            ("aNd", TokenKind.AND),
            ("Or", TokenKind.OR),
            ("nOT", TokenKind.NOT),
            ("IN", TokenKind.IN),
            ("Contains", TokenKind.CONTAINS),
            ("TRUE", TokenKind.TRUE),
            ("False", TokenKind.FALSE),
            ("NULL", TokenKind.NULL),
            ("Null", TokenKind.NULL),
        ):
            with self.subTest(spelling=spelling):
                self.assertIs(single(spelling).kind, kind)

    def test_boolean_values(self) -> None:
        for spelling in ("true", "True", "TRUE"):
            with self.subTest(spelling=spelling):
                self.assertIs(single(spelling).value, True)
        for spelling in ("false", "False", "FALSE"):
            with self.subTest(spelling=spelling):
                self.assertIs(single(spelling).value, False)

    def test_null_and_operator_keywords_have_no_value(self) -> None:
        for word in ("null", "and", "or", "not", "in", "contains"):
            with self.subTest(word=word):
                self.assertIsNone(single(word).value)

    def test_keyword_position(self) -> None:
        tokens = tokenize("a AND b")
        self.assertEqual(tokens[1], Token(TokenKind.AND, 2))


class TestIdentifiers(unittest.TestCase):
    def test_identifier_value_and_position(self) -> None:
        self.assertEqual(single("user"), Token(TokenKind.IDENTIFIER, 0, "user"))
        self.assertEqual(tokenize("  _x9")[0], Token(TokenKind.IDENTIFIER, 2, "_x9"))

    def test_identifier_case_is_preserved(self) -> None:
        self.assertEqual(single("UserName").value, "UserName")

    def test_identifier_character_classes(self) -> None:
        for word in ("a", "Z", "_", "__", "a1", "A_b_9", "_0"):
            with self.subTest(word=word):
                self.assertEqual(single(word), Token(TokenKind.IDENTIFIER, 0, word))

    def test_keyword_prefixed_words_are_identifiers(self) -> None:
        for word in (
            "TRUE_x",
            "true1",
            "android",
            "order",
            "notes",
            "index",
            "nullable",
            "falsey",
            "contains_",
            "_and",
        ):
            with self.subTest(word=word):
                self.assertEqual(single(word), Token(TokenKind.IDENTIFIER, 0, word))

    def test_leading_digit_splits_into_number_and_identifier(self) -> None:
        tokens = tokenize("1abc")
        self.assertEqual(tokens[0], Token(TokenKind.NUMBER, 0, 1))
        self.assertEqual(tokens[1], Token(TokenKind.IDENTIFIER, 1, "abc"))

    def test_dotted_path_tokens(self) -> None:
        self.assertEqual(
            tokenize("user.profile.age"),
            [
                Token(TokenKind.IDENTIFIER, 0, "user"),
                Token(TokenKind.DOT, 4),
                Token(TokenKind.IDENTIFIER, 5, "profile"),
                Token(TokenKind.DOT, 12),
                Token(TokenKind.IDENTIFIER, 13, "age"),
                Token(TokenKind.EOF, 16),
            ],
        )


class TestStrings(unittest.TestCase):
    def test_double_quoted(self) -> None:
        self.assertEqual(single('"hello"'), Token(TokenKind.STRING, 0, "hello"))

    def test_single_quoted(self) -> None:
        self.assertEqual(single("'hello'"), Token(TokenKind.STRING, 0, "hello"))

    def test_empty_strings(self) -> None:
        self.assertEqual(single('""').value, "")
        self.assertEqual(single("''").value, "")

    def test_position_is_opening_quote(self) -> None:
        tokens = tokenize('a == "x"')
        self.assertEqual(tokens[2], Token(TokenKind.STRING, 5, "x"))
        self.assertEqual(tokens[3].position, 8)

    def test_other_quote_kind_is_literal(self) -> None:
        self.assertEqual(single("\"it's\"").value, "it's")
        self.assertEqual(single("'say \"hi\"'").value, 'say "hi"')

    def test_whitespace_and_keywords_inside_are_kept(self) -> None:
        self.assertEqual(single("' a\tAND\nb '").value, " a\tAND\nb ")

    def test_escape_sequences(self) -> None:
        cases = {
            r'"\\"': "\\",
            r'"\""': '"',
            r'"\'"': "'",
            r"'\''": "'",
            r"'\"'": '"',
            r'"\n"': "\n",
            r'"\t"': "\t",
            r"'a\\b\nc\td'": "a\\b\nc\td",
        }
        for source, value in cases.items():
            with self.subTest(source=source):
                self.assertEqual(single(source), Token(TokenKind.STRING, 0, value))

    def test_escaped_backslash_before_closing_quote(self) -> None:
        self.assertEqual(single(r'"a\\"').value, "a\\")

    def test_adjacent_strings_are_separate_tokens(self) -> None:
        tokens = tokenize("'a''b'")
        self.assertEqual(tokens[0], Token(TokenKind.STRING, 0, "a"))
        self.assertEqual(tokens[1], Token(TokenKind.STRING, 3, "b"))


class TestNumbers(unittest.TestCase):
    def assert_number(self, source: str, value: int | float, value_type: type) -> None:
        token = single(source)
        self.assertIs(token.kind, TokenKind.NUMBER)
        self.assertIs(type(token.value), value_type)
        self.assertEqual(token.value, value)
        self.assertEqual(token.position, 0)

    def test_integers(self) -> None:
        for source, value in (("0", 0), ("42", 42), ("-7", -7), ("007", 7), ("-0", 0)):
            with self.subTest(source=source):
                self.assert_number(source, value, int)

    def test_floats(self) -> None:
        for source, value in (("3.14", 3.14), ("-0.5", -0.5), ("0.0", 0.0), ("10.25", 10.25)):
            with self.subTest(source=source):
                self.assert_number(source, value, float)

    def test_negative_number_position_is_minus_sign(self) -> None:
        tokens = tokenize("x > -7")
        self.assertEqual(tokens[2], Token(TokenKind.NUMBER, 4, -7))

    def test_number_followed_by_dot_and_number(self) -> None:
        self.assertEqual(
            tokenize("1.2.3"),
            [
                Token(TokenKind.NUMBER, 0, 1.2),
                Token(TokenKind.DOT, 3),
                Token(TokenKind.NUMBER, 4, 3),
                Token(TokenKind.EOF, 5),
            ],
        )

    def test_numbers_in_list(self) -> None:
        self.assertEqual(
            tokenize("[1,-2.5]"),
            [
                Token(TokenKind.LBRACKET, 0),
                Token(TokenKind.NUMBER, 1, 1),
                Token(TokenKind.COMMA, 2),
                Token(TokenKind.NUMBER, 3, -2.5),
                Token(TokenKind.RBRACKET, 7),
                Token(TokenKind.EOF, 8),
            ],
        )


class TestOperatorsAndPunctuation(unittest.TestCase):
    CASES: dict[str, TokenKind] = {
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

    def test_each_symbol(self) -> None:
        for source, kind in self.CASES.items():
            with self.subTest(source=source):
                self.assertEqual(single(source), Token(kind, 0))

    def test_all_symbols_in_sequence(self) -> None:
        source = " ".join(self.CASES)
        tokens = tokenize(source)

        expected = []
        position = 0
        for symbol, kind in self.CASES.items():
            expected.append(Token(kind, position))
            position += len(symbol) + 1
        expected.append(Token(TokenKind.EOF, len(source)))
        self.assertEqual(tokens, expected)

    def test_two_char_operators_are_greedy(self) -> None:
        self.assertEqual(kinds("a<=1"), [TokenKind.IDENTIFIER, TokenKind.LE, TokenKind.NUMBER, TokenKind.EOF])
        self.assertEqual(kinds("a>=1"), [TokenKind.IDENTIFIER, TokenKind.GE, TokenKind.NUMBER, TokenKind.EOF])
        self.assertEqual(kinds("====").count(TokenKind.EQ), 2)
        self.assertEqual(kinds("!==="), [TokenKind.NE, TokenKind.EQ, TokenKind.EOF])

    def test_adjacent_one_char_operators_are_separate_tokens(self) -> None:
        self.assertEqual(kinds("<>"), [TokenKind.LT, TokenKind.GT, TokenKind.EOF])
        self.assertEqual(kinds("><"), [TokenKind.GT, TokenKind.LT, TokenKind.EOF])
        self.assertEqual(kinds("()[]"), [
            TokenKind.LPAREN,
            TokenKind.RPAREN,
            TokenKind.LBRACKET,
            TokenKind.RBRACKET,
            TokenKind.EOF,
        ])

    def test_full_expression(self) -> None:
        self.assertEqual(
            tokenize("NOT (a.b != 'x' or c in [1, true, null])"),
            [
                Token(TokenKind.NOT, 0),
                Token(TokenKind.LPAREN, 4),
                Token(TokenKind.IDENTIFIER, 5, "a"),
                Token(TokenKind.DOT, 6),
                Token(TokenKind.IDENTIFIER, 7, "b"),
                Token(TokenKind.NE, 9),
                Token(TokenKind.STRING, 12, "x"),
                Token(TokenKind.OR, 16),
                Token(TokenKind.IDENTIFIER, 19, "c"),
                Token(TokenKind.IN, 21),
                Token(TokenKind.LBRACKET, 24),
                Token(TokenKind.NUMBER, 25, 1),
                Token(TokenKind.COMMA, 26),
                Token(TokenKind.TRUE, 28, True),
                Token(TokenKind.COMMA, 32),
                Token(TokenKind.NULL, 34),
                Token(TokenKind.RBRACKET, 38),
                Token(TokenKind.RPAREN, 39),
                Token(TokenKind.EOF, 40),
            ],
        )


class TestErrorType(SyntaxErrorAssertions):
    def test_syntax_error_is_filter_error(self) -> None:
        error = self.assert_error_at("@", 0)
        self.assertIsInstance(error, FilterError)


class TestStringErrors(SyntaxErrorAssertions):
    def test_unterminated_string_reports_opening_quote(self) -> None:
        for source, position in (
            ('"abc', 0),
            ("'abc", 0),
            ('a == "abc', 5),
            ("x == 'it", 5),
            ('"', 0),
            ("'abc\"", 0),
            ('"abc\'', 0),
        ):
            with self.subTest(source=source):
                self.assert_error_at(source, position)

    def test_unterminated_after_escaped_quote(self) -> None:
        self.assert_error_at(r'a == "abc\"', 5)

    def test_unterminated_with_trailing_backslash(self) -> None:
        self.assert_error_at('x == "abc\\', 5)

    def test_invalid_escape_reports_backslash(self) -> None:
        for source, position in (
            (r'"\x"', 1),
            (r"'ab\q'", 3),
            (r'a == "ok\r"', 8),
            ('"\\u0041"', 1),
            (r'"\0"', 1),
            (r'"\\\a"', 3),
        ):
            with self.subTest(source=source):
                self.assert_error_at(source, position)

    def test_invalid_escape_in_unterminated_string_reports_backslash(self) -> None:
        self.assert_error_at(r'"ab\z', 3)


class TestOperatorErrors(SyntaxErrorAssertions):
    def test_lone_equals(self) -> None:
        for source, position in (("=", 0), ("a = 1", 2), ("a =", 2), ("a =! 1", 2)):
            with self.subTest(source=source):
                self.assert_error_at(source, position)

    def test_lone_bang(self) -> None:
        for source, position in (("!", 0), ("a ! 1", 2), ("a !", 2), ("a ! = 1", 2)):
            with self.subTest(source=source):
                self.assert_error_at(source, position)

    def test_equals_left_over_after_two_char_operator(self) -> None:
        for source, position in (("<==", 2), (">==", 2), ("!==", 2), ("===", 2), ("< =", 2), ("> =", 2)):
            with self.subTest(source=source):
                self.assert_error_at(source, position)

    def test_bang_after_valid_tokens(self) -> None:
        self.assert_error_at("a == 1 !", 7)


class TestNumberErrors(SyntaxErrorAssertions):
    def test_lone_minus(self) -> None:
        for source, position in (("-", 0), ("x > -", 4), ("x > - 5", 4), ("-a", 0), ("--1", 0), ("-.5", 0)):
            with self.subTest(source=source):
                self.assert_error_at(source, position)

    def test_trailing_dot_reports_dot(self) -> None:
        for source, position in (("3.", 1), ("x == 3.", 6), ("-3.", 2), ("42. ", 2), ("3.x", 1), ("3..4", 1)):
            with self.subTest(source=source):
                self.assert_error_at(source, position)


class TestUnexpectedCharacterErrors(SyntaxErrorAssertions):
    def test_unexpected_characters(self) -> None:
        for char in ("@", "#", "$", "%", "&", "|", "+", "*", "/", ";", ":", "{", "}", "~", "`", "^", "?"):
            with self.subTest(char=char):
                self.assert_error_at(char, 0)
                self.assert_error_at(f"a == 1 {char}", 7)

    def test_non_ascii_letters_and_digits_are_unexpected(self) -> None:
        for source, position in (("\u00e9", 0), ("ab \u00fc", 3), ("x == \u0661", 5), ("\u540d\u5b57", 0)):
            with self.subTest(source=source):
                self.assert_error_at(source, position)

    def test_non_ascii_inside_identifier_reports_that_character(self) -> None:
        self.assert_error_at("caf\u00e9", 3)

    def test_first_error_wins(self) -> None:
        self.assert_error_at("a @ 'unterminated", 2)


if __name__ == "__main__":
    unittest.main()
