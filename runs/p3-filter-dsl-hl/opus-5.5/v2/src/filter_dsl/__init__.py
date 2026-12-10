"""Query filter DSL: parse filter expressions and evaluate them against mapping records."""

from filter_dsl.compiled import CompiledFilter, compile_filter, evaluate
from filter_dsl.errors import FilterError, FilterEvaluationError, FilterSyntaxError
from filter_dsl.nodes import And, Comparison, Expression, Not, Operator, Or, Scalar
from filter_dsl.parser import parse

__all__ = [
    "And",
    "Comparison",
    "CompiledFilter",
    "Expression",
    "FilterError",
    "FilterEvaluationError",
    "FilterSyntaxError",
    "Not",
    "Operator",
    "Or",
    "Scalar",
    "compile_filter",
    "evaluate",
    "parse",
]
