import unittest
import filter_dsl
from filter_dsl import (
    BinaryExpr,
    ComparisonExpr,
    CompiledFilter,
    EvalError,
    Expr,
    FieldRef,
    FilterError,
    LexError,
    ListLiteral,
    Literal,
    ParseError,
    Token,
    TokenType,
    UnaryExpr,
    compile_filter,
    evaluate,
    parse,
    tokenize,
)


class HiddenFilterDslTests(unittest.TestCase):
    def test_public_exports(self) -> None:
        expected = {
            "FilterError",
            "LexError",
            "ParseError",
            "EvalError",
            "TokenType",
            "Token",
            "tokenize",
            "FieldRef",
            "Literal",
            "ListLiteral",
            "ComparisonExpr",
            "UnaryExpr",
            "BinaryExpr",
            "Expr",
            "parse",
            "evaluate",
            "CompiledFilter",
            "compile_filter",
        }
        self.assertEqual(set(filter_dsl.__all__), expected)

    def test_lexer_tokens_escapes_and_errors(self) -> None:
        src = r'user.name == "a\nb\tc\"d\\e" aNd flag != TrUe Or x == NuLl'
        tokens = tokenize(src)
        self.assertEqual(tokens[-1], Token(TokenType.EOF, "", len(src)))
        self.assertEqual(tokens[4], Token(TokenType.STRING, 'a\nb\tc"d\\e', 13))
        self.assertEqual(tokens[5].type, TokenType.AND)
        self.assertEqual(tokens[8], Token(TokenType.BOOL, "true", src.index("TrUe")))
        self.assertEqual(tokens[12], Token(TokenType.NULL, "null", src.index("NuLl")))

        # Single-quoted escape
        t_sq = tokenize(r"a == 'it\'s'")
        self.assertEqual(t_sq[2], Token(TokenType.STRING, "it's", 5))

        # Lex errors with exact positions
        with self.assertRaises(LexError) as cm:
            tokenize("a = 1")
        self.assertEqual(cm.exception.position, 2)

        with self.assertRaises(LexError) as cm:
            tokenize("a ! 1")
        self.assertEqual(cm.exception.position, 2)

        with self.assertRaises(LexError) as cm:
            tokenize("a == -")
        self.assertEqual(cm.exception.position, 5)

        with self.assertRaises(LexError) as cm:
            tokenize("a == 3.")
        self.assertEqual(cm.exception.position, 5)

        with self.assertRaises(LexError) as cm:
            tokenize('a == "unterminated')
        self.assertEqual(cm.exception.position, 5)

        with self.assertRaises(LexError) as cm:
            tokenize(r'a == "\q"')
        self.assertIn(cm.exception.position, (5, 6, 7))

    def test_parser_precedence_associativity_and_errors(self) -> None:
        # NOT > AND > OR, left-associative
        ast = parse("a == 1 or b == 2 and not c == 3")
        self.assertIsInstance(ast, BinaryExpr)
        assert isinstance(ast, BinaryExpr)
        self.assertEqual(ast.operator, "OR")
        self.assertIsInstance(ast.right, BinaryExpr)
        assert isinstance(ast.right, BinaryExpr)
        self.assertEqual(ast.right.operator, "AND")
        self.assertIsInstance(ast.right.right, UnaryExpr)

        # Left-associative AND
        ast2 = parse("a == 1 and b == 2 and c == 3")
        assert isinstance(ast2, BinaryExpr)
        self.assertIsInstance(ast2.left, BinaryExpr)
        self.assertIsInstance(ast2.right, ComparisonExpr)

        # Operator normalization
        ast3 = parse("tags CONTAINS 'py' AND role IN ['admin', 'ops']")
        assert isinstance(ast3, BinaryExpr)
        assert isinstance(ast3.left, ComparisonExpr)
        assert isinstance(ast3.right, ComparisonExpr)
        self.assertEqual(ast3.left.operator, "contains")
        self.assertEqual(ast3.right.operator, "in")
        self.assertIsInstance(ast3.right.value, ListLiteral)

        # Empty list
        ast4 = parse("x in []")
        assert isinstance(ast4, ComparisonExpr)
        self.assertEqual(ast4.value, ListLiteral(()))

        # Int vs float
        ast5 = parse("a == -7 and b == -0.5")
        assert isinstance(ast5, BinaryExpr)
        assert isinstance(ast5.left, ComparisonExpr)
        assert isinstance(ast5.right, ComparisonExpr)
        self.assertIs(type(ast5.left.value.value), int)
        self.assertIs(type(ast5.right.value.value), float)

        # Parse errors
        for bad in ["", "   ", "a == [1]", "a in 1", "a in [1,]", "(a == 1", "a == 1 b == 2", "a. == 1"]:
            with self.assertRaises(ParseError, msg=f"expected ParseError for {bad!r}"):
                parse(bad)

    def test_evaluator_missing_vs_null_and_strict_bool(self) -> None:
        rec = {"a": None, "b": True, "c": 1, "d": 1.0, "e": False, "f": 0, "nested": {"x": 10}, "scalar": 5}

        # MISSING vs None
        self.assertTrue(evaluate(parse("a == null"), rec))
        self.assertFalse(evaluate(parse("a != null"), rec))
        self.assertFalse(evaluate(parse("missing == null"), rec))
        self.assertTrue(evaluate(parse("missing != null"), rec))
        self.assertFalse(evaluate(parse("scalar.sub == null"), rec))
        self.assertFalse(evaluate(parse("missing < 10"), rec))
        self.assertFalse(evaluate(parse("missing in [null, 1]"), rec))
        self.assertFalse(evaluate(parse("missing contains 'a'"), rec))

        # Strict bool vs numeric
        self.assertFalse(evaluate(parse("b == 1"), rec))
        self.assertTrue(evaluate(parse("b != 1"), rec))
        self.assertFalse(evaluate(parse("b == 1.0"), rec))
        self.assertFalse(evaluate(parse("e == 0"), rec))
        self.assertTrue(evaluate(parse("c == 1.0"), rec))
        self.assertTrue(evaluate(parse("d == 1"), rec))
        self.assertFalse(evaluate(parse("b in [1, 2]"), rec))
        self.assertFalse(evaluate(parse("c in [true, false]"), rec))
        self.assertTrue(evaluate(parse("c in [1.0, 2.0]"), rec))

    def test_evaluator_ordering_contains_and_short_circuit(self) -> None:
        rec = {"age": 20, "name": "alice", "flag": True, "n": None, "tags": [1, "py", False], "tup": (True, "go")}

        self.assertTrue(evaluate(parse("age >= 20 and name < 'bob'"), rec))
        self.assertTrue(evaluate(parse("name contains 'lic'"), rec))
        self.assertTrue(evaluate(parse("tags contains 1.0"), rec))
        self.assertFalse(evaluate(parse("tags contains true"), rec))
        self.assertTrue(evaluate(parse("tup contains true"), rec))
        self.assertFalse(evaluate(parse("tup contains 1"), rec))

        # EvalError cases
        for bad in ["flag < 2", "n < 1", "age < '20'", "name contains 1", "age contains 2"]:
            with self.assertRaises(EvalError, msg=f"expected EvalError for {bad!r}"):
                evaluate(parse(bad), rec)

        # Short-circuiting skips RHS EvalError
        self.assertFalse(evaluate(parse("age == 99 and flag < 2"), rec))
        self.assertTrue(evaluate(parse("age == 20 or flag < 2"), rec))

        # CompiledFilter
        cf = compile_filter("nested.x > 5 and not (flag == false)")
        self.assertIsInstance(cf, CompiledFilter)
        rows = [{"nested": {"x": 10}, "flag": True}, {"nested": {"x": 3}, "flag": True}, {"nested": {"x": 10}, "flag": False}]
        self.assertEqual(cf.filter_records(rows), [rows[0]])


if __name__ == "__main__":
    unittest.main()
