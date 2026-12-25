# 评审汇总：p4-event-ticket-hl / sonnet-5.6 (v1)

- **去重校准后问题数**：`0/4/6`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 票券弹窗遮罩使用 `bg-black/[0.13] backdrop-blur-none`，未将背后红色封面与标题洗淡，前后景层次明显偏离参考图 (astra, fable)
2. 全局弱化文字 `--text-muted`（`#6b7078`）与次级色（`#5c6168`）几乎合并，倒计时 `--accent-countdown`（`#a94b0d`）由亮橙变为棕橙，压平了整页视觉层级 (astra, fable)
3. 取消报名确认弹窗在 320px 窄屏下两个不换行按钮单行排布会溢出，票券弹窗在横屏矮视口下因 `top-[max(1rem,15vh)]` 与 `max-h-[calc(100dvh-2rem)]` 组合可能裁切底部 (astra)
4. 多处交互控件移除默认轮廓后仅保留 20%–30% 透明度焦点环（低于 3:1），且票券弹窗桌面端将唯一可聚焦关闭按钮设为 `md:sr-only` 导致初始焦点不可见 (astra, fable)

## Low

1. `About Event` 标题字号偏大且区块下移约 15px、`Presented by` 因 `md:pt-2` 下移约 8px、报名卡描边偏重，品牌星标、二维码与邀请图标造型与参考图存在细微偏差 (astra, fable)
2. `setCommunitySubscription` 及调用方 `SubscribeToggle` 未捕获 API 异常且项目缺少 `error.tsx`，订阅接口报错时无法在页内给出反馈与重试 (astra, fable)
3. 移动端正文内联链接 `The One Person Framework` 行高仅 24px，未扩展至 44px 触控热区 (astra)
4. 邀请、取消/恢复报名、联系主办方与举报的 Playwright 测试未充分验证写入持久化，日历测试直接请求 `/api/calendar` 绕过下载入口且未校验 `VEVENT`，且 `tests/support.ts` 统一等待 `networkidle` (astra)
5. **Apple Wallet** 按钮为可聚焦 `<button>` 但无 `onClick` 也未禁用 (fable)
6. 存在局部冗余：`FormDialog` 的 `isOpen` 受控状态多余，`community-actions.ts` 重复实现 `try/catch` 与 `revalidatePath`（未复用 `runMutation`），且 `actions.ts` 中取消、恢复与提醒的成功文案未被展示，无参写操作未统一经 Zod 封装 (astra, fable)
