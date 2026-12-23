## Coverage
- 对比了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并逐项检查了 `compare/` 中的两张总览和八张原尺寸局部图，覆盖全部 16 个组件。
- 原图为 3024 × 1890，按 2× 换算为 1512 × 945。以下尺寸和坐标均为 CSS px，按原图 → 候选图排列。坐标从视口左上角算起。测量了边界、文字着墨范围、间距、换行、虚线周期和阴影衰减。颜色取自画面，文字用笔画内部的代表色。
- 页面底色均为 `#f3f5f7`。两栏均从 y=68 开始，左栏 x=292、宽 330，右栏 x=654、宽 566，栏间距 32，整体居中。未发现 Page layout 偏差。时钟和倒计时只比较样式。

## Findings

### High
None.

### Medium
1. **[Top navigation] 导航和工具图标与 Create Event 一样深** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event/navigation.tsx:19`)
   - **Evidence**: Events、Calendars、Discover、时钟、搜索和通知从约 `#a3a5a6` 变成 `#666b70`。Create Event 从约 `#656768` 变成同一颜色。票形图标从 15 × 13 变成 15 × 11，日历增加了横线，铃铛下缘从弧形变平。时钟文字左端从 x=1178.5 移到 1184.5，Create Event 从 x=1308 移到 1310。
   - **Impact**: 整排导航都很醒目，原图单独强调的 Create Event 混在其中。

2. **[Registration card] 倒计时变成深棕橙色，底栏明显加深** (`compare/s1-right-column-card.png`, `src/features/event/registration.tsx:15`, `src/features/event/registration.tsx:33`, `src/features/event/registration-controls.tsx:81`, `src/features/event/ticket.tsx:10`)
   - **Evidence**: 倒计时数字从亮橙约 `#ec7739` 变成 `#ad4706`。底栏两行字和箭头从约 `#a3a5a6` 变成 `#686d72`，文字向右、向下各约 2，箭头向左约 2、向下约 2.5。分隔线宽 532 → 528。确认和取消说明从约 `#6a6b6f` 变成 `#5c6168`，取消行末从 x=1133.5 收到 1127。日历图标更方，二维码按钮从密集方格变成四角扫描框，钱包多了深色轮廓。卡面同为 `#f8f8fa`，下沿阴影在 x=970、y=665 处从 `#f2f4f5` 加深为 `#eaecee`。
   - **Impact**: 倒计时失去亮橙强调，准备事项与确认信息的视觉分量接近，操作图标和卡片边缘也更突出。

3. **[About Event] 正文变宽，末段提前换行** (`compare/s1-right-column-about.png`, `src/features/event/details.tsx:52`, `src/app/globals.css:19`)
   - **Evidence**: 栏宽相同，普通正文笔画略细，We have 开头的一行宽 448 → 455.5，Ted Johansson 开头的一行宽 544 → 约 553。末段首行原图到 “demonstration,”，候选图只到 “exciting”，行末从 x=1215.5 退到 1110.5。粗体小标题宽 354.5 → 352.5，链接从约 `#6c7277` 变成偏蓝的 `#606b75`。
   - **Impact**: 正文与粗体小标题的反差更大，视口底部多出约 105 的行尾空白。

### Low
1. **[Event cover] 粉色光晕收得更快** (`compare/s1-left-column-top.png`, `src/app/page.tsx:35`)
   - **Evidence**: 封面同为 330 × 330，红底同为 `#d9132d`。左侧 x=275、y=260 处从 `#f2e4e7` 变成 `#f1e8eb`，下方 x=457、y=430 处从 `#f2e4e7` 变成 `#f1eaed`。沿 x=540 向下，绿色通道回升到 235 的位置从 y=438 提前到 432.5。
   - **Impact**: 封面两侧和社区介绍上方的粉色更淡，范围略窄。

2. **[Presented by] 订阅图标轮廓不同，网站图标更深** (`compare/s1-left-column-top.png`, `src/features/event/subscription.tsx:30`, `src/features/event/community.tsx:8`)
   - **Evidence**: 订阅图标从头肩相连、勾在右下的人像变成圆头与肩线分开、勾在右侧的人像。地球图标从约 `#a0a2a4` 变成 `#676c72`。微标签宽 73 → 71，介绍首行宽 328 → 326，介绍文字从约 `#686a6e` 变成 `#5c6168`。
   - **Impact**: 社区介绍下方的网站入口更显眼，订阅按钮的人像也更方正。

3. **[Hosted By] 主办人列表略靠上，X 图标更深** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:14`, `src/features/event/community.tsx:41`, `src/features/event/details.tsx:41`)
   - **Evidence**: 分隔线 y=617.5 → 615，两张头像上沿分别从 634.5、672.5 移到 632、670。首位姓名右端 x=434.5 → 437.5。X 左端 x=608 → 611，颜色约 `#a1a3a5` → `#676c72`。Hosted By、Going 和 About Event 共用的小标题从约 `#676b6e` 变成 `#5c6168`，分隔线从 `#e5e7e9` 变成 `#e1e3e5`。
   - **Impact**: 主办人区块与上方的距离稍短，分区标题、横线和社交入口更醒目。

4. **[Going] 与主办人列表的间距偏小** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:48`)
   - **Evidence**: 从最后一张主办人头像底边到 Going 标题字顶，间距 30.5 → 28.5。从该头像底边到 Going 分隔线，间距 55.5 → 52.5。头像组和摘要随之上移，摘要从约 `#676b6e` 变成 `#5c6168`。
   - **Impact**: 参加者区块与主办人列表靠得更近，摘要略深。

5. **[Utility links] 两条辅助链接偏深** (`compare/s1-left-column-bottom.png`, `src/features/event/feedback.tsx:14`, `src/features/event/community.tsx:58`)
   - **Evidence**: Contact the Host 和 Report Event 从约 `#a3a5a6` 变成 `#686d72`。前者可见宽度 111 → 108，与参加者摘要之间的净空约 29 → 31。
   - **Impact**: 两个链接的颜色接近上方摘要，原图的浅灰层次减弱。

6. **[Featured badge] 地区图标变成直角，前缀加深** (`compare/s1-right-column-title.png`, `src/features/event/details.tsx:11`)
   - **Evidence**: 绿色图标同为 18 × 18，原图四角圆润，顶边绿色部分约宽 12，候选图为直角，顶边宽 18。Featured in 和箭头从约 `#9d9fa0` 变成 `#64696d`，箭头左端 x=829 → 831。
   - **Impact**: 图标边角更硬，Singapore 与前缀的明暗差缩小。

7. **[Event title] 标题笔画更厚，字间更紧** (`compare/s1-right-column-title.png`, `src/features/event/details.tsx:17`)
   - **Evidence**: 同样在 November 后换行。两行可见字高分别为 43.5 → 45.5、42.5 → 45。以像素平均通道值低于 140 为界，SG 与 November 之间的净空从 15 收到 13，首行总宽仅从 415 变为 416。主色约 `#0f151a` → `#131517`。
   - **Impact**: 标题保持两行，但字形更密，尤其是 November。

8. **[Schedule & venue rows] 日期和场地名偏低，外链箭头下沉** (`compare/s1-right-column-title.png`, `src/features/event/details.tsx:19`, `src/features/event/details.tsx:30`)
   - **Evidence**: 日期和场地名字顶分别从 y=240、298 移到 242、300，日期行宽 191 → 194。外链箭头顶边 y=300.5 → 304。时间行宽 173.5 → 171.5，时间和城市从约 `#676b6e` 变成 `#5c6168`。
   - **Impact**: 两行主次文字靠得更近，箭头相对场地名略低。

9. **[Backdrop] 遮罩下的封面红色更浓** (`compare/overview-screen-2.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: x=330、y=280 处两张详情图都是 `#d9132d`，打开弹窗后原图为 `#b58285`，候选图为 `#af727b`。空白处 x=145、y=300 从原图的 `#ced0d1` 变成 `#d1d1d3`。
   - **Impact**: 背景灰色略浅，红色封面透过遮罩更显眼。

10. **[Modal container] 底部投影较浅，消退更快** (`compare/s2-modal.png`, `src/features/event/ticket.tsx:13`)
   - **Evidence**: 弹窗均从 x=586、y=142 开始，约 340 × 432。面板内部 x=735、y=450 从 `#f7f7f7` 变成 `#faf9fa`。沿 x=630，y=600 的投影从 `#b9bbbc` 变成 `#c3c3c5`，到 y=660 时原图仍为 `#c7c9ca`，候选图已回到背景色 `#d1d1d3`。
   - **Impact**: 面板略亮，底部与背景之间的阴影范围缩小。

11. **[QR frame] 外框虚线更长、更疏** (`compare/s2-modal.png`, `src/features/event/ticket.tsx:15`)
   - **Evidence**: 沿上边框 y=171 测量，实线段和空隙约从 4 和 2 变成 6 和 4，重复周期 6 → 10。外框均为 284 × 276，二维码均为 200 × 200，距外框左右各 42、上下各 38。黑白图案一致，深色块约 `#131517` → `#191819`。
   - **Impact**: 二维码周围的细密短虚线变成了间距更大的长虚线。

12. **[Ticket details] 邮箱少显示一个字母，字段值略低** (`compare/s2-modal.png`, `src/features/event/ticket.tsx:18`, `src/features/event/ticket.tsx:21`, `src/features/event/ticket.tsx:28`)
   - **Evidence**: 邮箱截断位置从 “alexsmith.mobbi…” 提前到 “alexsmith.mobb…”。姓名和邮箱值的字顶均从 y=540 移到 542，标签位置基本相同。票面标题从约 `#151515` 变成 `#0a0a0a`，Name 和 Email 标签笔画略细。
   - **Impact**: 标签与值之间的空隙稍大，省略号前能看到的邮箱前缀更短。

COUNTS: H=0 M=3 L=12
