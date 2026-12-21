# 评审汇总：p2-kv-store-hl / gpt-6.3-astra (v2)

- **去重校准后问题数**：`0/0/4`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. No test checks that purge_expired inside a transaction leaves expired entries in outer transactions or the base store untouched and uncounted (SPEC §9); tests/store.rs:106-130 only expires an innermost-scope entry. (astra, fable)
2. live_entries (src/store.rs:119-126) eagerly copies every matching transactional change into a temporary BTreeMap, so is_empty and limited scans cost time and memory linear in uncommitted keys instead of stopping at the limit. (astra)
3. The full nested commit test (tests/store.rs:284-287) asserts only that key a exists, never that its value is the recreated b"new", so no test checks a committed value at depth 0 (SPEC §10). (astra)
4. The error formatting test (tests/store.rs:324-330) never exercises the VersionMismatch actual=None Display branch at src/error.rs:31. (fable)
