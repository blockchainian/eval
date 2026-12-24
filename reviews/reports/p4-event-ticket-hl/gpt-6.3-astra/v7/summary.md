# 评审汇总：p4-event-ticket-hl / gpt-6.3-astra (v7)

- **去重校准后问题数**：`0/2/6`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 全部 8 处位图 `<Image>` 均使用 `unoptimized`，关闭了 `next/image` 缩放与 AVIF/WebP 格式优化 (fable)
2. 订阅开关同时切换 `aria-label` 与 `aria-pressed`，导致已订阅状态被读屏播报为语义冲突的 “Unsubscribe, pressed” (astra, fable)

## Low

1. 取消报名请求提交中未禁用 **Keep Ticket**，关闭弹窗后已发出的取消请求仍会继续完成 (astra)
2. 移动端菜单点击指向当前路由的 **Events** 链接后未自动关闭菜单弹窗 (astra)
3. 传给客户端组件 `Reminder` 的 `readiness` 对象包含未使用的 `profileComplete` 字段 (astra)
4. 桌面端次要文字与倒计时颜色偏深、部分操作图标轮廓不一致、票券弹窗 `bg-white/85` 轻微透字，以及移动端 44px 行内点击区拉高正文与取消句行距 (astra, fable)
5. `globals.css` 存在未使用的设计变量，组件内重复硬编码色值且控件底色存在轻微漂移 (fable)
6. `/api/calendar` 代理路由未捕获上游 `fetch` 网络异常，上游不可达时直接抛出 500 (fable)
