# 评审汇总：p4-event-ticket / sonnet-5.6 (v1)

- **去重校准后问题数**：`0/6/7`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 次要文字和倒计时颜色偏深，弱化层级不明显 (astra, fable)
2. 移动菜单键盘焦点对比度低，桌面票券弹窗焦点落在隐藏的关闭按钮上 (astra, fable)
3. 票券弹窗只叠加 13% 黑色，背景未明显淡化 (astra, fable)
4. 移动端正文链接点击区域高度不足 44 px (astra)
5. 票券弹窗最大高度未扣除顶部偏移，横屏下底部信息可能被裁切 (astra)
6. 邀请、取消及恢复报名的测试未验证服务端持久化结果 (astra)

## Low

1. 左侧社区介绍低约 8 px，About Event 正文低约 15 px，区块标题偏大 (astra, fable)
2. 品牌标志和邀请按钮图标轮廓不符 (fable)
3. 订阅写入异常未就地处理，缺少错误提示和重试入口 (astra, fable)
4. Apple Wallet 按钮没有任何行为 (fable)
5. FormDialog 的受控状态多余，多处 Server Action 重复封装请求与刷新逻辑 (fable)
6. 日历测试绕过页面链接，未验证实际下载入口和活动内容 (astra)
7. 每个端到端测试都等待网络空闲，增加固定等待时间 (astra)

Astra 第 5 项未计入。取消和恢复报名均无入参，没有需要校验的用户数据。
