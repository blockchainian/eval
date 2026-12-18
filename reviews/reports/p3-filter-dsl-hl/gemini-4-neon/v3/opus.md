## Verification
- 在 `/tmp/opus-blind/c12` 里运行了 `PYTHONPATH=src python3 -m unittest discover -s tests -v`，结果：`Ran 76 tests in 0.002s`，`OK`，76 个全部通过，0 失败、0 错误。

## Findings

### High
None.

### Medium
None.

### Low
1. **超长整数字面量会抛出 `ValueError`，而不是返回结果或抛出 `FilterError`** (`src/filter_dsl/lexer.py:160`)
   - **Evidence**：`_read_number` 对整数直接调用 `int(source[start:pos])`，前面不检查位数。Python 3.11+ 默认限制整数字符串最多 4300 位，例如 `x == 999…9` 写了 4301 位，符合语法，却会在 `int()` 里触发 `ValueError`。这个异常没有被捕获，也没有转换成 `FilterSyntaxError`。
   - **Impact**：SPEC 规定“一个或多个整数位”就是合法的 `int` 字面量，并且出错时要报告 `FilterError` 体系下的结构化异常。在这个极端输入下，调用方只捕获 `FilterError` 是接不住这个异常的。实际很少会遇到，所以只算轻微的边界问题。

2. **evaluator 里有走不到的防御性分支** (`src/filter_dsl/evaluator.py:84`)
   - **Evidence**：
     - `evaluator.py:84-87` 检查 `in` 的右值是不是 tuple，但 parser 总会为 `in` 生成 tuple。
     - `evaluator.py:107` 处理“不支持的比较运算符”，但 `ComparisonOp` 这个 `Literal` 已经穷举了所有运算符，前面的分支也都处理过了。
     - `evaluator.py:128` 处理“不支持的表达式节点”，但 `Expr` 是封闭的联合类型，四种节点前面都处理过了。
   - **Impact**：通过 parser 生成的 AST 都走不到这三处，属于死代码，只增加阅读负担，不影响行为。

COUNTS: H=0 M=0 L=2
