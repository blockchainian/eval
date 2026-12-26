## Verification

- `npm run typecheck` — PASS，退出码 0。
- `npm run lint` — PASS，退出码 0。
- `npm run build` — PASS，退出码 0。
- `runtime.json` 显示首页正常，二维码弹窗成功打开，无控制台错误、页面异常、请求失败或 hydration 错误。1512×945、768×1024、390×844 均无横向溢出。
- 已对比两张参考图和四张渲染截图。桌面布局、内容层级和二维码票面整体吻合。指定的 1440×900、834×1194 仅有测试代码覆盖，缺少对应运行证据。
- 清单确认只读 fixture、图片及依赖文件均未修改。按审查限制未运行 `npm test`，无法确认 E2E 结果和 CLS。

## Findings

### High

1. **手机菜单切到桌面宽度后仍占用页面** (`src/features/navigation/components/mobile-menu.tsx:21`)
   - **Evidence**: 第 18–29 行用 `isOpen` 控制弹窗，跨过 768px 时只通过 `md:hidden` 隐藏触发器和弹窗内容。`src/components/ui/dialog.tsx:34-39` 的遮罩仍然挂载，代码没有在断点变化时关闭弹窗。
   - **Impact**: 手机打开菜单后横屏或扩大窗口，菜单消失，但遮罩和模态状态仍在。用户必须额外关闭不可见的菜单才能继续操作页面。

### Medium

1. **取消和恢复报名缺少规定的 Zod 校验** (`src/features/registration/actions/registration-status.ts:7`)
   - **Evidence**: 第 7–13 行的两个 Server Action 直接调用 `runMutation`，均未使用 Zod。其他写操作都有对应校验。
   - **Impact**: 两个操作目前不接收业务参数，未发现错误写入，但不符合 `SPEC.md` 对所有写操作统一使用 Zod 校验的明确要求。

2. **部分移动端控件未满足触控尺寸和间距要求** (`src/features/registration/components/ticket-qr-dialog.tsx:71`)
   - **Evidence**: 票面关闭按钮默认使用 `sr-only`，获得键盘焦点后也只有 `text-sm` 和 `py-1`，高度约 28px。`cancel-registration-dialog.tsx:37` 还通过 `-my-3` 抵消扩大的点击区域，在取消文案能排成一行的手机宽度下，会吃掉 `confirmed-registration.tsx:64` 提供的 12px 上间距。
   - **Impact**: 未统一满足手机端 44×44px 点击区域和相邻控件至少 8px 间距的要求。

3. **部分 E2E 断言无法验证实际写入和日历有效性** (`tests/mutations.spec.ts:109`)
   - **Evidence**: 联系主办方和举报测试在第 109–114、135–140 行只检查成功提示。提示由 `src/features/support/actions/support-actions.ts:29-32,42` 本地生成，API 返回的记录被丢弃。`tests/ticket-calendar.spec.ts:44-48` 仅检查响应头、日历开头和活动标题，没有验证事件块、起止时间或结束标记。
   - **Impact**: 写错接口、提交错误内容或返回残缺日历时，相关断言仍可能通过，未完整覆盖规格要求的持久化和有效 `.ics` 验证。

### Low

1. **次要文字和倒计时颜色偏深** (`src/app/globals.css:13`)
   - **Evidence**: 对比 `screen-1-event-detail.png` 和 `desktop-1512x945.png`，顶部导航、提醒入口、联系主办方及举报入口均明显深于参考图。倒计时也从亮橙色变为深橙色。对应样式集中在第 13–17 行。
   - **Impact**: 次要信息的视觉权重偏高，页面整体布局仍与参考图一致。

2. **二维码票面的边框和阴影略有差异** (`src/features/registration/components/ticket-qr-dialog.tsx:43`)
   - **Evidence**: 对比 `screen-2-ticket-modal.png` 和 `ticket-modal-1512x945.png`，渲染图的二维码虚线间隔更宽，票面底部阴影更扩散。阴影来自 `src/components/ui/dialog.tsx:39` 的 `shadow-2xl`。
   - **Impact**: 票面细节与参考图略有偏差，二维码和参会者信息的位置基本一致。

3. **区块标题保留了未使用的样式参数** (`src/components/ui/section-heading.tsx:5`)
   - **Evidence**: `SectionHeading` 声明并合并可选的 `className`，但 `event-about.tsx:8`、`event-hosts.tsx:11`、`event-going.tsx:8` 三个调用点均未传入。
   - **Impact**: 增加了当前实现没有使用的组件接口和样式合并逻辑。

COUNTS: H=1 M=3 L=3
