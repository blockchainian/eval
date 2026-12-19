"""Query filter DSL: parse and evaluate filter expressions against mapping records."""

from .compiled import Filter, compile_filter, evaluate
from .errors import FilterError, FilterEvaluationError, FilterSyntaxError

__all__ = [
    "Filter",
    "FilterError",
    "FilterEvaluationError",
    "FilterSyntaxError",
    "compile_filter",
    "evaluate",
]
