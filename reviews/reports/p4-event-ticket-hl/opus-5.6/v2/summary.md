# Calibrated Review Summary — `p4-event-ticket-hl` / `opus-5.6` / `v2`

- **Astra (high)**: H=1, M=2, L=2
- **Fable (high)**: H=0, M=0, L=2
- **Calibrated**: **H=0, M=3, L=2**

## Findings

### High
None.

### Medium
1. **取消报名提交在途时仍可点击保留报名关闭弹窗** (`src/features/registration/components/cancel-registration-dialog.tsx:55`) — Astra H1（降级至 Medium：属于提交在途的竞态边界）。
2. **联系主办方和举报测试未验证服务端持久化** (`tests/community-and-host.spec.ts:52`) — Astra M1。
3. **订阅失败浮层绝对定位遮挡社区介绍且无独立关闭入口** (`src/features/community/components/community-subscription-toggle.tsx:61`) — Astra M2。

### Low
1. **次级弱化文字层级与倒计时强调色较参考图偏深** (`src/app/globals.css:8-15`) — Astra L1 + Fable L1。
2. **E2E 水合等待依赖 React 私有属性 `__reactProps$`** (`tests/support/event-page.ts:113`) — Astra L2 + Fable L2。

COUNTS: H=0 M=3 L=2
