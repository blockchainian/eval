from __future__ import annotations

import unittest

from filter_dsl.errors import FilterSyntaxError
from filter_dsl.lexer import Token, TokenKind, tokenize


class TestWhitespaceAndIdentifiers(unittest.TestCase):
    def test_empty_and_whitespace_only(self) -> None:
        self.assertEqual(tokenize(""), [Token(TokenKind.EOF, None, 0)])
        self.assertEqual(tokenize(" \t\n\r "), [Token(TokenKind.EOF, None, 5)])

    def test_identifiers_and_offsets(self) -> None:
        tokens = tokenize("  foo _bar baz_123 A9 ")

        self.assertEqual(
            tokens,
            [
                Token(TokenKind.IDENT, "foo", 2),
                Token(TokenKind.IDENT, "_bar", 6),
                Token(TokenKind.IDENT, "baz_123", 11),
                Token(TokenKind.IDENT, "A9", 19),
                Token(TokenKind.EOF, None, 22),
            ],
        )

    def test_identifiers_starting_with_keywords(self) -> None:
        tokens = tokenize("android order not_null in_list contains_all true_val false1 nullable")

        self.assertEqual(
            [(t.kind, t.value) for t in tokens[:-1]],
            [
                (TokenKind.IDENT, "android"),
                (TokenKind.IDENT, "order"),
                (TokenKind.IDENT, "not_null"),
                (TokenKind.IDENT, "in_list"),
                (TokenKind.IDENT, "contains_all"),
                (TokenKind.IDENT, "true_val"),
                (TokenKind.IDENT, "false1"),
                (TokenKind.IDENT, "nullable"),
            ],
        )

    def test_non_ascii_whitespace_rejected(self) -> None:
        for source, expected_offset in [
            ("a\u00a0b", 1),
            ("  \u3000x", 2),
            ("a\vb", 1),
            ("a\fb", 1),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    tokenize(source)
                self.assertEqual(ctx.exception.offset, expected_offset)

    def test_non_ascii_identifiers_rejected(self) -> None:
        for source, expected_offset in [
            ("café", 3),
            ("α == 1", 0),
            ("变量 == 1", 0),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    tokenize(source)
                self.assertEqual(ctx.exception.offset, expected_offset)


class TestKeywords(unittest.TestCase):
    def test_case_insensitive_logical_and_operator_keywords(self) -> None:
        tokens = tokenize("AND and AnD OR or NOT not IN in CONTAINS CoNtAiNs")

        self.assertEqual(
            [t.kind for t in tokens],
            [
                TokenKind.AND,
                TokenKind.AND,
                TokenKind.AND,
                TokenKind.OR,
                TokenKind.OR,
                TokenKind.NOT,
                TokenKind.NOT,
                TokenKind.IN,
                TokenKind.IN,
                TokenKind.CONTAINS,
                TokenKind.CONTAINS,
                TokenKind.EOF,
            ],
        )

    def test_case_insensitive_boolean_and_null_literals(self) -> None:
        tokens = tokenize("true TRUE TrUe false FALSE FaLsE null NULL NuLl")

        self.assertEqual(
            [(t.kind, t.value, type(t.value)) for t in tokens[:-1]],
            [
                (TokenKind.BOOL, True, bool),
                (TokenKind.BOOL, True, bool),
                (TokenKind.BOOL, True, bool),
                (TokenKind.BOOL, False, bool),
                (TokenKind.BOOL, False, bool),
                (TokenKind.BOOL, False, bool),
                (TokenKind.NULL, None, type(None)),
                (TokenKind.NULL, None, type(None)),
                (TokenKind.NULL, None, type(None)),
            ],
        )


class TestStringsAndEscapes(unittest.TestCase):
    def test_single_and_double_quoted_strings(self) -> None:
        tokens = tokenize('''"" '' "hello" 'world' "it's" 'say "hi"' ''')

        self.assertEqual(
            tokens,
            [
                Token(TokenKind.STRING, "", 0),
                Token(TokenKind.STRING, "", 3),
                Token(TokenKind.STRING, "hello", 6),
                Token(TokenKind.STRING, "world", 14),
                Token(TokenKind.STRING, "it's", 22),
                Token(TokenKind.STRING, 'say "hi"', 29),
                Token(TokenKind.EOF, None, 40),
            ],
        )

    def test_supported_escape_sequences(self) -> None:
        tokens = tokenize(r'"a\\b\"c\'d\ne\tf" ' + r"'x\\y\"z\'w\nu\tv'")

        self.assertEqual(tokens[0], Token(TokenKind.STRING, "a\\b\"c'd\ne\tf", 0))
        self.assertEqual(tokens[1], Token(TokenKind.STRING, "x\\y\"z'w\nu\tv", 19))

    def test_unterminated_string_error_offset(self) -> None:
        for source, expected_offset in [
            ('"unterminated', 0),
            ("  'unterminated", 2),
            ('x == "trailing\\', 5),
            ("'", 0),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    tokenize(source)
                self.assertEqual(ctx.exception.offset, expected_offset)

    def test_invalid_escape_sequence_error_offset(self) -> None:
        for source, expected_offset in [
            (r'"bad\xescape"', 4),
            (r'  "line\rbreak"', 7),
            (r"'null\0char'", 5),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    tokenize(source)
                self.assertEqual(ctx.exception.offset, expected_offset)


class TestNumbers(unittest.TestCase):
    def test_integers_and_floats(self) -> None:
        tokens = tokenize("0 42 -7 -0 3.14 -0.5 100.001")

        self.assertEqual(
            tokens,
            [
                Token(TokenKind.INT, 0, 0),
                Token(TokenKind.INT, 42, 2),
                Token(TokenKind.INT, -7, 5),
                Token(TokenKind.INT, 0, 8),
                Token(TokenKind.FLOAT, 3.14, 11),
                Token(TokenKind.FLOAT, -0.5, 16),
                Token(TokenKind.FLOAT, 100.001, 21),
                Token(TokenKind.EOF, None, 28),
            ],
        )
        self.assertIs(type(tokens[0].value), int)
        self.assertIs(type(tokens[2].value), int)
        self.assertIs(type(tokens[4].value), float)
        self.assertIs(type(tokens[5].value), float)

    def test_lone_minus_error_offset(self) -> None:
        for source, expected_offset in [
            ("-", 0),
            ("x == -", 5),
            ("x == - 5", 5),
            ("x == -a", 5),
            ("x == -.5", 5),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    tokenize(source)
                self.assertEqual(ctx.exception.offset, expected_offset)

    def test_trailing_dot_error_offset(self) -> None:
        for source, expected_offset in [
            ("3.", 1),
            ("x == 3. ", 6),
            ("x == 3.abc", 6),
            ("-5.", 2),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    tokenize(source)
                self.assertEqual(ctx.exception.offset, expected_offset)

    def test_non_ascii_digits_rejected(self) -> None:
        for source, expected_offset in [
            ("١٢٣", 0),
            ("x == １", 5),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    tokenize(source)
                self.assertEqual(ctx.exception.offset, expected_offset)


class TestOperatorsAndPunctuation(unittest.TestCase):
    def test_all_operators_and_punctuation(self) -> None:
        tokens = tokenize("()[] , . == != < <= > >=")

        self.assertEqual(
            tokens,
            [
                Token(TokenKind.LPAREN, "(", 0),
                Token(TokenKind.RPAREN, ")", 1),
                Token(TokenKind.LBRACKET, "[", 2),
                Token(TokenKind.RBRACKET, "]", 3),
                Token(TokenKind.COMMA, ",", 5),
                Token(TokenKind.DOT, ".", 7),
                Token(TokenKind.EQ, "==", 9),
                Token(TokenKind.NEQ, "!=", 12),
                Token(TokenKind.LT, "<", 15),
                Token(TokenKind.LTE, "<=", 17),
                Token(TokenKind.GT, ">", 20),
                Token(TokenKind.GTE, ">=", 22),
                Token(TokenKind.EOF, None, 24),
            ],
        )

    def test_lone_equals_and_bang_error_offsets(self) -> None:
        for source, expected_offset in [
            ("=", 0),
            ("x = 1", 2),
            ("!", 0),
            ("x ! 1", 2),
            ("!x", 0),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    tokenize(source)
                self.assertEqual(ctx.exception.offset, expected_offset)


class TestUnexpectedCharactersAndExpressions(unittest.TestCase):
    def test_unexpected_characters_error_offsets(self) -> None:
        for source, expected_offset in [
            ("@", 0),
            ("x == 1 && y == 2", 7),
            ("x == 1 || y == 2", 7),
            ("a + b", 2),
            ("a;b", 1),
        ]:
            with self.subTest(source=source):
                with self.assertRaises(FilterSyntaxError) as ctx:
                    tokenize(source)
                self.assertEqual(ctx.exception.offset, expected_offset)

    def test_complex_expression_token_stream(self) -> None:
        source = 'NOT (user.age >= 18 and tags in ["a", -2.5, null, true])'
        tokens = tokenize(source)

        self.assertEqual(
            tokens,
            [
                Token(TokenKind.NOT, "NOT", 0),
                Token(TokenKind.LPAREN, "(", 4),
                Token(TokenKind.IDENT, "user", 5),
                Token(TokenKind.DOT, ".", 9),
                Token(TokenKind.IDENT, "age", 10),
                Token(TokenKind.GTE, ">=", 14),
                Token(TokenKind.INT, 18, 17),
                Token(TokenKind.AND, "and", 20),
                Token(TokenKind.IDENT, "tags", 24),
                Token(TokenKind.IN, "in", 29),
                Token(TokenKind.LBRACKET, "[", 32),
                Token(TokenKind.STRING, "a", 33),
                Token(TokenKind.COMMA, ",", 36),
                Token(TokenKind.FLOAT, -2.5, 38),
                Token(TokenKind.COMMA, ",", 42),
                Token(TokenKind.NULL, None, 44),
                Token(TokenKind.COMMA, ",", 48),
                Token(TokenKind.BOOL, True, 50),
                Token(TokenKind.RBRACKET, "]", 54),
                Token(TokenKind.RPAREN, ")", 55),
                Token(TokenKind.EOF, None, 56),
            ],
        )


if __name__ == "__main__":
    unittest.main()
