import unittest
from collections import UserDict, defaultdict
from dataclasses import FrozenInstanceError

import filter_dsl
from filter_dsl import (
    BinaryExpr,
    ComparisonExpr,
    CompiledFilter,
    EvalError,
    FieldRef,
    FilterError,
    LexError,
    ListLiteral,
    Literal,
    ParseError,
    Token,
    TokenType as T,
    UnaryExpr,
    compile_filter,
    evaluate,
    parse,
    tokenize,
)


class LexerTests(unittest.TestCase):
    def test_whitespace_and_keyword_boundaries(self) -> None:
        source = " \t_In2.\nOrDer\rAnD oR NOT in ConTains TRUE fAlSe Null"
        self.assertEqual(tokenize(source), [
            Token(T.IDENT, "_In2", 2),
            Token(T.DOT, ".", 6),
            Token(T.IDENT, "OrDer", 8),
            Token(T.AND, "AnD", 14),
            Token(T.OR, "oR", 18),
            Token(T.NOT, "NOT", 21),
            Token(T.IN, "in", 25),
            Token(T.CONTAINS, "ConTains", 28),
            Token(T.BOOL, "true", 37),
            Token(T.BOOL, "false", 42),
            Token(T.NULL, "null", 48),
            Token(T.EOF, "", len(source)),
        ])
        self.assertEqual(tokenize(""), [Token(T.EOF, "", 0)])

    def test_adjacent_symbols_and_numbers(self) -> None:
        self.assertEqual(tokenize("([42,-7,3.14,-0.5])==!=<=>=<>"), [
            Token(T.LPAREN, "(", 0),
            Token(T.LBRACKET, "[", 1),
            Token(T.NUMBER, "42", 2),
            Token(T.COMMA, ",", 4),
            Token(T.NUMBER, "-7", 5),
            Token(T.COMMA, ",", 7),
            Token(T.NUMBER, "3.14", 8),
            Token(T.COMMA, ",", 12),
            Token(T.NUMBER, "-0.5", 13),
            Token(T.RBRACKET, "]", 17),
            Token(T.RPAREN, ")", 18),
            Token(T.EQ, "==", 19),
            Token(T.NEQ, "!=", 21),
            Token(T.LTE, "<=", 23),
            Token(T.GTE, ">=", 25),
            Token(T.LT, "<", 27),
            Token(T.GT, ">", 28),
            Token(T.EOF, "", 29),
        ])

    def test_string_escapes_and_character_offsets(self) -> None:
        for quote in ("'", '"'):
            with self.subTest(quote=quote):
                source = " " + quote + r"é\\\"\'\n\t" + quote + " ''"
                self.assertEqual(tokenize(source), [
                    Token(T.STRING, "é\\\"'\n\t", 1),
                    Token(T.STRING, "", len(source) - 2),
                    Token(T.EOF, "", len(source)),
                ])

    def test_error_positions(self) -> None:
        for source, offset in [
            ("x = 1", 2), ("x !", 2), (" -", 1), ("-.2", 0),
            ("3.", 1), ("-12.a", 3), ("  'open", 2), (' "open', 1),
            (r"x == 'a\q'", 7), ("x@", 1), ("aé", 1), ("\v", 0),
        ]:
            with self.subTest(source=source), self.assertRaises(LexError) as error:
                tokenize(source)

            self.assertEqual(error.exception.position, offset)
            self.assertTrue(error.exception.message)


class ParserTests(unittest.TestCase):
    def test_precedence_and_parentheses(self) -> None:
        a, b, c = [ComparisonExpr(FieldRef((name,)), "==", Literal(1)) for name in "abc"]
        self.assertEqual(
            parse("a==1 or b==1 And not NOT c==1"),
            BinaryExpr("OR", a, BinaryExpr("AND", b, UnaryExpr("NOT", UnaryExpr("NOT", c)))),
        )
        self.assertEqual(
            parse("NOT ((a==1 OR b==1) AND c==1)"),
            UnaryExpr("NOT", BinaryExpr("AND", BinaryExpr("OR", a, b), c)),
        )

    def test_left_associativity(self) -> None:
        a, b, c = [parse(f"{name}==1") for name in "abc"]
        for op in ("AND", "OR"):
            with self.subTest(op=op):
                self.assertEqual(
                    parse(f"a==1 {op} b==1 {op} c==1"),
                    BinaryExpr(op, BinaryExpr(op, a, b), c),
                )

    def test_paths_and_scalar_operators(self) -> None:
        for op in ("==", "!=", "<", "<=", ">", ">=", "CoNtAiNs"):
            with self.subTest(op=op):
                self.assertEqual(
                    parse(f"User.info._id {op} 'abc'"),
                    ComparisonExpr(FieldRef(("User", "info", "_id")), op.lower(), Literal("abc")),
                )

    def test_lists_keep_literal_types(self) -> None:
        self.assertEqual(parse("x IN []"), ComparisonExpr(FieldRef(("x",)), "in", ListLiteral(())))
        expr = parse("x iN [-7, 1.0, 'a', true, FALSE, NULL]")
        values = (-7, 1.0, "a", True, False, None)
        expected = ListLiteral(tuple(Literal(value) for value in values))
        self.assertEqual(expr, ComparisonExpr(FieldRef(("x",)), "in", expected))
        for item, value in zip(expr.value.items, values, strict=True):
            self.assertIs(type(item.value), type(value))

    def test_error_positions(self) -> None:
        for source, offset in [
            ("", 0), (" \n", 2), ("x", 1), ("x. == 1", 3), ("x == ", 5),
            ("x == [1]", 5), ("x in 1", 5), ("x contains []", 11),
            ("x in [1,]", 8), ("x in [1", 7), ("x in [1 2]", 8),
            ("x in [[1]]", 6), ("x == y", 5), ("(x==1", 5),
            ("x==1 y==2", 5), ("x==1 AND", 8), ("()", 1), ("true == 1", 0),
        ]:
            with self.subTest(source=source), self.assertRaises(ParseError) as error:
                parse(source)

            self.assertEqual(error.exception.position, offset)
            self.assertTrue(error.exception.message)


class EvaluatorTests(unittest.TestCase):
    def test_nested_lookup_and_missing_values(self) -> None:
        record = UserDict({"user": UserDict({"name": None})})
        self.assertTrue(evaluate(parse("user.name == null"), record))
        self.assertFalse(evaluate(parse("user.name != null"), record))

        for missing in ({}, {"user": {}}, {"user": None}, {"user": ["name"]}, defaultdict(dict)):
            for condition in ("== null", "== 1", "< true", "in [null]", "contains 1", "!= null"):
                with self.subTest(record=missing, condition=condition):
                    result = evaluate(parse(f"user.name {condition}"), missing)
                    self.assertIs(result, condition == "!= null")

    def test_strict_equality_across_operators(self) -> None:
        for value, literal, expected in [
            (True, "1", False), (False, "0", False), (True, "1.0", False),
            (0.0, "false", False), (1, "true", False), (1, "1.0", True),
            (True, "true", True), (None, "null", True), ("1", "1", False),
        ]:
            with self.subTest(value=value, literal=literal):
                record = {"x": value}
                self.assertIs(evaluate(parse(f"x == {literal}"), record), expected)
                self.assertIs(evaluate(parse(f"x != {literal}"), record), not expected)
                self.assertIs(evaluate(parse(f"x in ['other', {literal}]"), record), expected)
                self.assertFalse(evaluate(parse("x in []"), record))
                for seq in (["other", value], ("other", value)):
                    self.assertIs(evaluate(parse(f"x contains {literal}"), {"x": seq}), expected)

    def test_ordering(self) -> None:
        for rhs, values in [("2.0", (1, 2, 3)), ("'b'", ("a", "b", "c"))]:
            for op, results in [
                ("<", (True, False, False)), ("<=", (True, True, False)),
                (">", (False, False, True)), (">=", (False, True, True)),
            ]:
                expr = parse(f"x {op} {rhs}")
                for value, expected in zip(values, results, strict=True):
                    with self.subTest(value=value, op=op, rhs=rhs):
                        self.assertIs(evaluate(expr, {"x": value}), expected)

    def test_invalid_ordering(self) -> None:
        for value, rhs in [
            (True, "1"), (1, "false"), (False, "true"), (None, "0"),
            (1, "null"), ("1", "2"), (2, "'1'"), ([], "1"), ({}, "1"),
        ]:
            with self.subTest(value=value, rhs=rhs), self.assertRaises(EvalError) as error:
                evaluate(parse(f"x < {rhs}"), {"x": value})

            self.assertTrue(error.exception.message)

    def test_string_containment_and_invalid_types(self) -> None:
        expr = parse("x contains 'bc'")
        self.assertTrue(evaluate(expr, {"x": "abcd"}))
        self.assertFalse(evaluate(expr, {"x": "aBCd"}))
        for value in (None, True, 3, {"bc": 1}, {"bc"}):
            with self.subTest(value=value), self.assertRaises(EvalError):
                evaluate(expr, {"x": value})

        with self.assertRaises(EvalError):
            evaluate(parse("x contains 1"), {"x": "123"})

    def test_short_circuiting_skips_only_unneeded_branches(self) -> None:
        for op, skip in [("AND", False), ("OR", True)]:
            with self.subTest(op=op):
                expr = parse(f"NOT x == false {op} y > 1")
                self.assertIs(evaluate(expr, {"x": skip, "y": None}), skip)
                with self.assertRaises(EvalError):
                    evaluate(expr, {"x": not skip, "y": None})


class PublicApiTests(unittest.TestCase):
    def test_exports_and_errors(self) -> None:
        self.assertCountEqual(filter_dsl.__all__, [
            "FilterError", "LexError", "ParseError", "EvalError", "TokenType",
            "Token", "tokenize", "FieldRef", "Literal", "ListLiteral", "ComparisonExpr",
            "UnaryExpr", "BinaryExpr", "Expr", "parse", "evaluate", "CompiledFilter", "compile_filter",
        ])
        for cls in (LexError, ParseError, EvalError):
            self.assertTrue(issubclass(cls, FilterError))

    def test_compiled_filter_reuse_and_record_identity(self) -> None:
        source = " active == true AND age >= 18 "
        compiled = compile_filter(source)
        self.assertIsInstance(compiled, CompiledFilter)
        self.assertEqual(compiled.source, source)
        self.assertEqual(compiled.ast, parse(source))
        records = [{"active": True, "age": 23}, {}, {"active": True, "age": 18}]
        self.assertTrue(compiled.matches(records[0]))
        self.assertFalse(compiled.matches(records[1]))

        matches = compiled.filter_records(iter(records))
        self.assertEqual(matches, [records[0], records[2]])
        self.assertIs(matches[0], records[0])
        self.assertIs(matches[1], records[2])

    def test_frozen_data(self) -> None:
        compiled = compile_filter("NOT x in [1] OR y == 2")
        comparison = compiled.ast.left.operand
        for obj, attr in [
            (compiled, "source"), (compiled.ast, "left"), (compiled.ast.left, "operand"),
            (comparison, "operator"), (comparison.field, "path"), (comparison.value, "items"),
            (comparison.value.items[0], "value"), (tokenize("x")[0], "position"),
        ]:
            with self.subTest(obj=obj), self.assertRaises(FrozenInstanceError):
                setattr(obj, attr, None)
