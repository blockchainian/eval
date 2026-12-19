# 评审汇总：p2-kv-store-hl / opus-5.5 (v2)

- **去重校准后问题数**：`0/1/2`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. scan_prefix, len, and is_empty materialize the entire store into a temporary BTreeMap (and Vec for len/is_empty) even without transactions or with small/zero limits (astra, fable)

## Low

1. Conditional-write failure tests do not verify expiration metadata preservation on live TTL entries or expired-entry preservation (astra)
2. Missing test coverage for expired transactional shadowing before purge and expired-before-limit ordering in scan_prefix (fable)
