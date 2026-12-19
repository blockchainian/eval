**要点**
- 整体合格，没有严重问题
- 三项检查全过，没有横向溢出
- 截图目录是空的，视觉只能看代码判断
- 只有 7 条小问题

**结论**：`typecheck`、`lint`、`build` 的 exit_code 都是 0；运行时 `errors: []`，desktop/tablet/mobile 的 overflow 都为空。`verify.json` 列了 4 张截图，但 `_review_artifacts/screenshots/` 是空目录，所以布局和视觉结论只来自静态代码。只读文件（`SPEC.md`、`mock-api/fixture.ts`、`public/images/*`）没被改，依赖没变，没有 barrel 文件。数据接线、7 个写操作的 Server Action 和 Zod 校验、`revalidatePath('/')`、日历代理、服务端/客户端边界、移动端顺序和触控尺寸都符合规格。没有 P0/P1/P2。

- [P3] 封面光晕淡到几乎看不见 — src/app/page.module.css:19-28  
  渐变在 73% 处就透明，再乘 `opacity: 0.24`。按算，封面边缘外露部分的峰值透明度约 3%，四角为 0，在 `#f3f5f7` 上只差约 6 个色阶。规格要的 `themeColor` 柔光基本没体现。修法：把透明止点放到封面外，或把不透明度提到 0.4 以上。

- [P3] 票面弹窗的虚线框包住了整张卡 — src/features/event/registration.module.css:159-192（src/features/event/ticket-pass.tsx:24-45）  
  规格要求虚线圆角框只框二维码和留白，活动标题在框下方。现在 `.ticketPass` 的虚线边框把二维码、标题、分隔线、姓名邮箱全包进去了，`.qrFrame` 自己没有边框。修法：把虚线边框和圆角移到 `.qrFrame`。

- [P3] 手机端不显示 `viewer.clockDisplay` — src/features/event/header.module.css:187-191  
  `<768px` 时 `.clock` 直接 `display: none`，也没放进菜单。390 宽下头部剩余空间约 150px，放得下。修法：保留时钟，或挪进菜单面板。

- [P3] `Presented by` 不是小标签 — src/features/event/community.tsx:13-27  
  规格是 logo 旁的 micro-label 加名称。现在它是独占一行的 `h2`，样式和 `Hosted By` 标题一样（`text-sm font-semibold`），层级和规格不符。修法：改成 logo 右侧、名称上方的小号次要色文字。

- [P3] 四个写操作没接住 action 抛错 — src/features/event/registration-actions.tsx:22-29,74-81,113-118；src/features/event/reminder-settings.tsx:37-45  
  订阅和留言弹窗都有 `try/catch`，但邀请、取消、恢复、提醒没有。Server Action 请求本身失败时，异常会从 transition 抛出，项目里又没有 `src/app/error.tsx`，整页会变成默认错误页。修法：四处统一加 `catch` 并显示行内错误。

- [P3] 弹窗外壳重复实现 — src/features/event/header-controls.tsx:9-34，src/features/event/registration-dialog.tsx:9-33  
  两处各写了一套“标题 + 关闭按钮”的外壳，样式也各一份（`.dialogHead` 和 `.dialogHeader`）。另外 `max-height` 和 `overflow-y` 已经加进 src/components/ui/dialog.tsx:39，却又在 src/features/event/registration.module.css:150-153 和 src/features/event/community-message-dialog.tsx:43 重复了两次。修法：只留一个外壳组件，删掉重复样式。

- [P3] 头部加了规格外的假功能和错位锚点 — src/features/event/header-controls.tsx:36-55，src/features/event/header.tsx:18-22，src/app/page.tsx:38-39  
  搜索弹窗只是拿输入去匹配当前这一个活动标题。页面还把 `featuredIn.href` 拆成 id 挂到社区区块上，结果点 “Featured in Singapore” 徽章或 “Discover” 会跳到 “Presented by”，语义不对。修法：搜索只留带 `aria-label` 的按钮，去掉这个 id 推导。
