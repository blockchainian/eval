## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` 通过。15 个测试全部通过，耗时 0.025 秒，退出码 0。

## Findings

### High
1. **带默认值的 Mapping 会把缺失字段当成已有字段** (`src/filter_dsl/comparison.py:19`)
   - **Evidence**: `_resolve` 直接调用 `current.get(key, _MISSING)`。继承 `UserDict` 且定义 `__missing__` 返回 `None` 的映射会把缺失字段解析为 `None`。
   - **Impact**: 违反缺失字段与显式 `None` 的区分。

### Medium
None.

### Low
1. **不可变性测试没有验证编译状态** (`tests/test_filter.py:151-154`)
   - **Evidence**: 测试只尝试覆盖 `matches` 方法，未尝试修改内部冻结字段 `_instructions`。
   - **Impact**: 无法发现 `frozen=True` 被移除的回归。

COUNTS: H=1 M=0 L=1
