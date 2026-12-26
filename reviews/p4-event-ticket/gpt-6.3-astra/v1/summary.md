# 评审汇总：p4-event-ticket / gpt-6.3-astra (v1)

- **去重校准后问题数**：`0/2/4`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 全部位图使用 `unoptimized`，关闭了 Next.js 的尺寸和格式优化 (fable)
2. 订阅开关同时切换 `aria-label` 和 `aria-pressed`，读屏时名称和状态语义冲突 (astra, fable)

## Low

1. 次要文字和倒计时偏深，二维码、钱包与 X 图标轮廓不符，移动端行内点击区拉大正文行距 (astra, fable)
2. 设计变量未使用，组件内有重复硬编码的色值 (fable)
3. 日历代理未捕获上游网络异常，连接失败时直接返回 500 (fable)
4. 取消报名请求发出后仍能点 Keep Ticket，关闭弹窗无法阻止取消 (astra)
