# 评审汇总：p4-event-ticket-hl / gpt-6.3-astra (v5)

- **去重校准后问题数**：`0/3/7`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 所有位图均使用 `<Image unoptimized>`，关闭了 `next/image` 缩放与 AVIF/WebP 格式优化 (fable)
2. **Add to Calendar** 链接使用自定义 `.event-action` 类而非 SPEC 指定的 `buttonVariants()` (astra)
3. 弹窗表单输入框使用 `border-neutral-400`，白底对比度约 2.6:1，低于 3:1 非文本对比度要求 (astra)

## Low

1. 取消报名后页面仍直接渲染 `going.featured` 中的本人头像，与已取消状态矛盾 (astra)
2. 次要文字与倒计时强调色较参考图偏深 (astra)
3. 局部图标（新加坡圆角徽章、X 字符、订阅/二维码轮廓）与间距/虚线边框存在细微偏差 (astra, fable)
4. 移动端为凑 44px 点击区撑高行内链接与控件，打乱正文行距与左缘对齐 (fable)
5. 订阅开关同时切换 `aria-label` 和 `aria-pressed`，读屏语义矛盾 (fable)
6. 订阅 Server Action 未包裹 `try/catch`，异常未以行内错误提示处理 (fable)
7. 提醒客户端组件接收未使用的 `profileComplete` 字段 (astra)
