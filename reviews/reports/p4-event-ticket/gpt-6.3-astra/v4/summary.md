# 评审汇总：p4-event-ticket / gpt-6.3-astra (v4)

- **去重校准后问题数**：`0/2/6`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 倒计时 12px 文字在白底上使用 `#c85d17`，对比度约 4.17:1，低于 4.5:1 要求 (astra)
2. 移动端 `Community` 在 DOM 中先于活动详情与报名卡，仅靠 CSS 重排，导致键盘焦点顺序与视觉阅读顺序不一致 (astra)

## Low

1. `Events` 导航项 `aria-current="page"` 与 Tailwind `aria-current:` 变体不匹配，视觉激活样式未生效 (astra, fable)
2. `Calendars`、`Discover`、`Create Event` 链接指向不存在的 `/calendars`、`/discover`、`/create` 路由 (astra, fable)
3. 1024px 以下平板与手机视口未显示 `viewer.clockDisplay` (fable)
4. 联系主办方和举报表单提交后同步重置非受控 `textarea`，失败时丢失用户输入 (fable)
5. 移动端换行后 **Invite a Friend** 按钮靠左排列而非右对齐 (astra)
6. 提醒设置测试在乐观更新关闭弹窗后立即查询 API，存在竞态风险 (astra)
