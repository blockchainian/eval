## Coverage
- 对照了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，用 `compare/` 的 8 张原尺寸局部图核对了全部 16 个组件。
- 原图均为 3024 × 1890，视口为 1512 × 945，DPR 为 2。下文尺寸和坐标均为 CSS px，按参考图、候选图的顺序列出。测量了组件边界、文字可见范围、行距、换行和截断位置、图标、虚线节距及同位置色值。文字颜色取字形内部近似值。
- 两图画布都是 `#f3f5f7`，内容从 x=292 到 1220。左右栏分别宽 330 和 566，栏间距 32，封面和徽章都从 y=68 开始。页面布局无差异。未计时钟和倒计时的内容变化。

## Findings

### High
None.

### Medium
1. **[Top navigation] 弱化的导航项和主操作变成同一深灰色** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event/site-header.tsx:17`)
   - **Evidence**: 星标、三个导航项、时钟、搜索和铃铛从约 `#a1a2a4` 变成 `#62676a`，与候选的 Create Event 同色。星标中心从 y=26 移到约 33，其余导航项仍居中在 y=26。票根图标高度从 13.5 缩至 11，日历轮廓更方，铃铛底部的圆弧与主体分开。时钟和 Create Event 左移约 3。
   - **Impact**: Create Event 不再突出，左端星标明显低于整行。
2. **[Presented by] 简介两处换行改变，社群名和箭头间距增大** (`compare/s1-left-column-top.png`, `src/features/event/attendee-community.tsx:15`, `src/features/event/attendee-community.tsx:19`, `src/features/event/subscription-toggle.tsx:28`)
   - **Evidence**: 简介首行从 y=478.5 移到 481.5，前两行末尾由 “Join us” 和 “make” 变为 “Join” 和 “and”，末行从 77 加宽至 119.5。社群名从 127 加宽至 132，箭头起点从 x=471 移到 478.5。箭头和地球图标从约 `#9fa1a3` 变为 `#62676a`。订阅圆钮直径约从 30 增至 32，侧身人像变为正面头像配勾。
   - **Impact**: 简介最后一行多了一个词，名称行更长，两个辅助图标更显眼。
3. **[Registration card] 钱包图标缩小，倒计时和底栏的强调色改变** (`compare/s1-right-column-card.png`, `src/features/event/registration-card.tsx:25`, `src/features/event/ticket-dialog.tsx:15`, `src/features/event/reminder-dialog.tsx:42`, `src/app/globals.css:13`)
   - **Evidence**: 钱包图案从约 14 × 10 缩到 6 × 5。二维码按钮的连续圆角线变为四角扫描框，邀请图标由空心弯箭头变为单线箭头。日历和邀请按钮分别由 148.5、135 加宽到 154、140。倒计时胶囊从约 132 × 25.5 增至 135 × 28，数字从亮橙约 `#e8763c` 变成棕橙 `#a44b14`。标题字宽从 84.5 增至 89，确认行更细，宽度从 519.5 减至 510.5。取消行从 459.5 加宽到 470.5，下划线从 `#e7e6e9` 加深到 `#c6c6c8`。底栏两行和箭头从约 `#a0a2a4` 加深到 `#62676a`。卡片浅色填充区高从 300 增至 302。
   - **Impact**: 钱包图案只剩很小的色块，倒计时不如参考图鲜亮，底栏与确认信息的视觉分量接近。
4. **[About Event] 正文换行改变，小标题明显更粗** (`compare/s1-right-column-about.png`, `src/features/event/event-about.tsx:8`, `src/features/event/event-about.tsx:11`, `src/features/event/event-about.tsx:22`)
   - **Evidence**: 开头介绍演讲的一行宽度从 448 增至 469.5。链接中的 “Person” 被挤到下一行，末段首行由 “demonstration,” 结尾变为 “exciting” 结尾。Rails 8 小标题宽度从 355 增至 371.5，按绿色通道低于 100 统计，深色笔画面积约从 1511 增至 2028 平方 px。链接下划线从 `#e0e2e4` 加深到 `#c2c4c5`。
   - **Impact**: 小标题在段落中更抢眼，链接断在不同的词上，视口末段首行右侧留下更多空白。

### Low
1. **[Event cover] 红色光晕范围略窄** (`compare/s1-left-column-top.png`, `src/app/page.tsx:29`)
   - **Evidence**: 两张封面均为 330 × 330。在 y=240 从左向右取样，绿色通道降到 239 以下的位置从 x=260 变为 268.5。封面左侧的点 (270, 240) 从 `#f3e7eb` 变为 `#f2edf0`，下方的点 (457, 430) 从 `#f2e4e7` 变为 `#f1eaed`。
   - **Impact**: 封面两侧和下方的粉红色更快淡入背景。
2. **[Hosted By] 主持人两行靠得更近，X 图标更深** (`compare/s1-left-column-bottom.png`, `src/features/event/attendee-community.tsx:26`, `src/features/event/attendee-community.tsx:33`)
   - **Evidence**: 标题和分隔线下移约 4，首个头像从 y=634.5 移至 638，两个头像的纵向中心距由 38 缩至 34。两个人名分别宽了 6 和 3。X 图标左移 2、下移 3，颜色从约 `#9ea0a2` 变为 `#62676a`。
   - **Impact**: 第一行更靠近第二行，右侧的 X 比参考图突出。
3. **[Going] 头像组略靠上，摘要更宽** (`compare/s1-left-column-bottom.png`, `src/features/event/attendee-community.tsx:41`)
   - **Evidence**: 分隔线和头像组分别从 y=751.5、768.5 移至 748、765。摘要从 y=805.5 移到 801.5，文字宽度从 223.5 增至 230。
   - **Impact**: 这一组更靠近主持人，摘要末尾向右延伸。
4. **[Utility links] 两个辅助链接更深，行距更大** (`compare/s1-left-column-bottom.png`, `src/features/event/event-message-dialogs.tsx:7`, `src/features/event/attendee-community.tsx:52`)
   - **Evidence**: 两行从约 `#a1a3a5` 变成 `#62676a`。Contact the Host 顶部均在 y=847.5，Report Event 从 y=876 移到 879.5。
   - **Impact**: 两个链接与上方摘要的颜色接近，彼此离得稍远。
5. **[Featured badge] 徽章变宽，前缀和箭头更深** (`compare/s1-right-column-title.png`, `src/features/event/event-heading.tsx:8`)
   - **Evidence**: 高度同为 28，宽度约从 192 增至 207。Singapore 字宽从 62 增至 68。Featured in 和箭头从约 `#9c9e9f` 变成 `#62676a`。
   - **Impact**: 徽章向右延伸，地区名与前缀的明暗对比减弱。
6. **[Event title] 标题字面略大、笔画更重** (`compare/s1-right-column-title.png`, `src/features/event/event-heading.tsx:14`)
   - **Evidence**: 两行断点相同。首行可见范围从 415.5 × 43.5 增至 425 × 45.5，第二行从 161.5 × 43 增至 166.5 × 45，两行顶部都低约 2.5。
   - **Impact**: 标题仍占两行，但字形更厚，右端略向外伸。
7. **[Schedule & venue rows] 两行间距稍大，定位针和外链箭头有别** (`compare/s1-right-column-title.png`, `src/features/event/event-heading.tsx:18`, `src/features/event/event-heading.tsx:29`)
   - **Evidence**: 日历和定位方块顶部由 y=237、295 变成 239、299，间距增加 2，后面的卡片随之下移 4。日期文字由 191 加宽至 199.5，时间行由 173.5 加宽至 177。定位针内圈更大、底端更尖，外链箭头从 x=784.5 移到 788.5，颜色从约 `#abafb1` 变成 `#62676a`。
   - **Impact**: 地点行与日期行稍分开，外链箭头更显眼。
8. **[Backdrop] 遮罩下的红色封面更暗** (`compare/overview-screen-2.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 在 (350, 225) 和 (401, 80) 两处，遮罩下的封面从 `#b58285` 变为 `#a5727a`。同屏空白背景在 (100, 300) 分别是 `#ced0d1` 和 `#cecfd1`。
   - **Impact**: 空白区域观感接近，弹窗左侧的大块红色更深。
9. **[Modal container] 票面底色更均匀，下方阴影更浅** (`compare/s2-modal.png`, `src/features/event/ticket-dialog.tsx:19`, `src/components/ui/dialog.tsx:39`)
   - **Evidence**: 宽度同为 340，高度约从 432.5 增至 437.5，底边从 y=574.5 到 578。左上角 (600, 165) 的淡粉色 `#f6efef` 和框内 (640, 260) 的 `#f9f9f9` 在候选中均为 `#f7f7f7`。下方 (745, 610) 的阴影从 `#bdbfc1` 变为 `#c5c6c6`，到 (745, 640) 已从参考的 `#c3c5c7` 变为 `#cfd0d1`。
   - **Impact**: 票面少了左上角的淡红色，下方阴影消退更快。
10. **[QR frame] 虚线更稀，二维码黑白反差更强** (`compare/s2-modal.png`, `src/features/event/ticket-dialog.tsx:22`)
   - **Evidence**: 框顶直线段由每段 4、间隔 2 变为每段 6、间隔 4。二维码可见宽度从 200 缩到 198，深浅色块从约 `#131517` 和 `#fafafa` 变为 `#000000` 和 `#ffffff`。
   - **Impact**: 边框的短划线间隔更明显，码区白底与周围票面有了清晰色差。
11. **[Ticket details] 字段值偏低，邮箱提前截断** (`compare/s2-modal.png`, `src/features/event/ticket-dialog.tsx:28`, `src/features/event/ticket-dialog.tsx:35`)
   - **Evidence**: 标签底部到字段值顶部的空隙从 10 增至 13。姓名宽度从 77.5 增至 81，邮箱显示从 “alexsmith.mobbi…” 变成 “alexsmith.mob…”，可见文字右端从 x=894 收至 888。
   - **Impact**: 两个值离标签更远，邮箱在省略号前少显示两个字母。

COUNTS: H=0 M=4 L=11
