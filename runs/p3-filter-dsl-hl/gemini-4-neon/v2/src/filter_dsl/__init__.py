"""Zero-dependency structured query filter DSL."""

from .errors import FilterError, FilterEvaluationError, FilterSyntaxError
from .evaluator import CompiledFilter, compile_filter, evaluate_filter

__all__ = [
    "CompiledFilter",
    "FilterError",
    "FilterEvaluationError",
    "FilterSyntaxError",
    "compile_filter",
    "evaluate_filter",
]
