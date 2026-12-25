## Verification

- `npm run typecheck` 通过，退出码 0。
- `npm run lint` 通过，退出码 0，无警告。
- `npm run build` 通过，退出码 0。
- `runtime.json` 显示首页正常渲染，票券弹窗成功打开，无控制台错误、页面异常、请求失败或水合错误。1512×945、768×1024、390×844 均无横向溢出。
- 已对比两张参考图和四张渲染截图。规格指定的 1440×900、834×1194 有测试代码覆盖，但没有对应的运行截图。按要求未运行 `npm test`，也未实测 CLS。

## Findings

### High

None.

### Medium

1. **次要信息的视觉层级明显偏重** (`src/app/globals.css:9`)
   - **Evidence**: 对比 `screen-1-event-detail.png` 和 `desktop-1512x945.png`，顶部导航、时钟、报名卡底部提醒、联系主办方和举报入口都明显偏深。`site-header.tsx:21`、`reminder-dialog.tsx:61`、`message-dialogs.tsx:17` 统一使用 `#5c6168`，与日期说明等普通次要正文同色。
   - **Impact**: 参考图中弱化的辅助信息与普通正文失去了明显的层级区分，影响两个页面状态的视觉还原。

2. **移动端邀请邮箱输入框不足 44 px** (`src/features/event/message-dialogs.tsx:20`)
   - **Evidence**: 第 56–67 行的邮箱输入框使用 `text-base`、`py-2` 和 1 px 边框，默认高度为 24 + 16 + 2 = 42 px，且没有设置最小高度。
   - **Impact**: 不符合规格要求的移动端交互控件至少 44×44 px。

### Low

1. **部分图标与参考图形状不符** (`src/features/event/site-header.tsx:23`)
   - **Evidence**: 参考图左上角是实心四角星，实际使用空心钻石 `Gem`。`message-dialogs.tsx:33` 的邀请图标也使用了折线箭头，参考图是弧形分享箭头。
   - **Impact**: 导航标识和操作按钮的图形细节存在可见偏差。

2. **报名卡确认邮箱缺少强调** (`src/features/event/registration-card.tsx:42`)
   - **Evidence**: 参考图中确认邮件地址使用较粗字重。第 42–44 行直接以统一字重渲染整个 `confirmationMessage`，实际截图中的邮箱与前面的说明文字同重。
   - **Impact**: 报名确认信息的重点不够突出。

3. **日历代理执行了无效的换行转换** (`src/app/api/calendar/route.ts:7`)
   - **Evidence**: 第 7–8 行假定上游返回字面量 `\r\n`，因此读取完整响应并执行替换。`mock-api/server.ts:39` 实际已经使用真正的 CRLF 拼接内容。
   - **Impact**: 增加了不必要的响应缓冲和字符串处理，注释也错误描述了上游格式。

4. **联系主办方和举报表单重复实现相同逻辑** (`src/features/event/message-dialogs.tsx:91`)
   - **Evidence**: 第 91–121 行与第 136–166 行重复实现了受控文本框、错误关联、提交状态和成功后的只读处理，主要差异仅为字段名、文案和 Server Action。
   - **Impact**: 同类表单行为需要维护两份，后续修改验证反馈或交互状态时容易遗漏。

5. **初始状态测试依赖已有报名状态** (`tests/event-detail.spec.ts:25`)
   - **Evidence**: 前三个测试假定用户已报名且票券有效。重置逻辑仅存在于第 100–108 行的 `Event mutations` 测试组。`playwright.config.ts:24` 允许复用已有服务，如果此前运行在取消报名后中断，首次渲染、票券和日历测试都会受影响。
   - **Impact**: 复用残留状态时，测试无法完全独立、确定地重复运行。

COUNTS: H=0 M=2 L=5
