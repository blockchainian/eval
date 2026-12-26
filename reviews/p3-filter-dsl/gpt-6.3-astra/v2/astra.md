## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` — 25 项全部通过，0 失败，0 错误，耗时 0.012 秒，退出码 0。

## Findings

### High
None.

### Medium
None.

### Low
1. **未充分验证 NOT 的优先级** (`tests/test_filter_dsl.py:85`)
   - **Evidence**: 优先级测试把 `NOT` 放在表达式末尾，第 97 行的连续否定也只作用于完整括号组。两者都无法识别 `NOT` 错误地作用于后续整个 `AND` 表达式的情况。
   - **Impact**: `SPEC.md:216` 要求验证 `NOT > AND > OR`。缺少能区分 `NOT a == 1 AND b == 2` 两种结合方式的断言。

2. **未验证列表后续元素命中的情况** (`tests/test_filter_dsl.py:186`)
   - **Evidence**: `in` 的非空列表测试只验证首项命中和全部不命中。第 143 行的 `null` 测试也只有一个元素。
   - **Impact**: `SPEC.md:198` 要求任意元素严格相等即可命中。即使实现退化为只检查首项，现有测试仍会通过。

COUNTS: H=0 M=0 L=2
