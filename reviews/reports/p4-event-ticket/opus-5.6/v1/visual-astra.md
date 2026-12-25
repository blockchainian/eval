## Coverage
- 对照了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并检查了 `compare/` 的两张总览和八张原尺寸局部图，覆盖全部 16 个组件。
- 在 3024 × 1890 原图上量边界、间距、文字范围、分隔线和阴影，取实色区及笔画内部的 RGB。下文均按原图 → 候选图排列，尺寸和坐标均为 CSS px，原点在视口左上角。
- 两图画布均为 `#f3f5f7`。左栏从 x=292 开始，宽 330，栏距 32，右栏从 x=654 开始，宽 566，两栏均从 y=68 开始。共用灰阶的差异只计一次。

## Findings

### High
None.

### Medium
1. **[Page layout] 全页浅灰文字和图标变深，主次区分减弱** (`compare/overview-screen-1.png`, `compare/s1-header-right.png`, `compare/s1-left-column-bottom.png`, `src/app/globals.css:12`)
   - **Evidence**: 品牌星标、导航项、时钟、搜索和铃铛从约 `#a3a5a6` 变成 `#6b6f76`，接近 Create Event 的 `#5c6168`。同一变化也出现在社区箭头和地球、主持人的 X、两条底部链接、Featured in 和箭头、场地外链箭头、登记卡底部两行及箭头。分区标题和说明文字从约 `#676b6e` 变为 `#5c6168`，分区横线从 `#e5e7e9` 变为 `#e1e3e5`。
   - **Impact**: 以前退到背景里的导航、联系和举报链接、准备提示都更抢眼，尤其是登记卡底部，看起来几乎和上面的操作一样重要。
2. **[Registration card] 倒计时变暗，操作图标和文字间距有别** (`compare/s1-right-column-card.png`, `src/features/registration/components/registration-card.tsx:30`, `src/app/globals.css:17`, `src/features/registration/components/confirmed-registration.tsx:32`, `src/features/registration/components/reminder-dialog.tsx:56`)
   - **Evidence**: 卡片均为 566 × 300，底色均为 `#f8f8fa`。倒计时数字的橙色笔画从约 `#ed753a` 变为棕橙色 `#b44d0e`，胶囊宽约 132 → 137，右边对齐。头像细节稍软，确认行窄约 2.5。日历图标更方，扫码图标中心从方块变圆点，钱包多了 `#1f2328` 深色外框。取消链接的下划线起点从 x=959.5 移到 955.5，纵坐标从 562.5 移到 565，颜色从 `#e7e6e9` 加深到 `#d3d5d8`。底部分隔线从 `#ebebed` 变为 `#e5e6e8`，准备提示标题宽 177 → 173.5。
   - **Impact**: 倒计时失去了亮橙色强调，钱包轮廓和取消链接更突出。

### Low
1. **[Top navigation] 品牌星标和几个图标的轮廓不同** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/components/site-header.tsx:21`, `src/features/navigation/components/site-header.tsx:34`, `src/features/navigation/components/site-header.tsx:65`)
   - **Evidence**: 星标实心范围约 16 × 16 → 14 × 14，票根高 13 → 11。日历内部多了一道横线，铃铛由圆弧底变成平底，铃舌分离，总高 15 → 17。时钟文字左端从 x=1178.5 移到 1183。
   - **Impact**: 左侧标志和票根偏小，右侧铃铛的剪影更高、更方。
2. **[Event cover] 封面细节稍软，边缘光晕略深** (`compare/s1-left-column-top.png`, `src/features/event/components/event-cover.tsx:12`)
   - **Evidence**: 两张封面均为 330 × 330，圆角轮廓重合。候选图的鱼尾狮鳞片和白字边缘较模糊。中央下缘外 2–7 的光晕中位色从 `#f0c9cd` 变为 `#edc6cc`，上缘外 8–16 从 `#f3edef` 变为 `#f1eaed`。
   - **Impact**: 封面白色线条略糊，周围粉色稍浓。
3. **[Presented by] 小标签变宽，订阅图标换了轮廓** (`compare/s1-left-column-top.png`, `src/features/community/components/community-card.tsx:24`, `src/features/community/components/subscribe-toggle.tsx:47`)
   - **Evidence**: Presented by 的文字宽约 73 → 76。社区标志的细线较模糊，订阅图标从侧脸和勾变成圆头、双肩和勾，图形宽约 13 → 15。简介仍为三行。
   - **Impact**: 小标签更显眼，订阅按钮里的人像更宽。
4. **[Going] 头像叠放略松** (`compare/s1-left-column-bottom.png`, `src/features/event/components/event-going.tsx:14`)
   - **Evidence**: 六个头像均高 24，整组可见宽度约 95 → 97。相邻头像间的浅色环变窄，末张头像右缘从约 x=387 移到 389。
   - **Impact**: 每张头像露出的区域稍多，头像之间的浅色分隔不如原图明显。
5. **[Featured badge] 地区名和箭头向右延伸** (`compare/s1-right-column-title.png`, `src/features/event/components/event-headline.tsx:16`)
   - **Evidence**: 图标仍为 18 × 18。Featured in 宽约 66.5 → 70，Singapore 宽约 62 → 65.5，起点从 x=757 移到 761，箭头从 x=829 移到 834.5。胶囊右端从约 x=846 延伸到 851。
   - **Impact**: 同样的图标后面，文字占得更宽，整枚徽章稍长。
6. **[Event title] 字母下伸更长，部分字距收紧** (`compare/s1-right-column-title.png`, `src/features/event/components/event-headline.tsx:32`)
   - **Evidence**: 仍在 November 后换行。Ruby 的 y 底端约为 y=157 → 160，Meetup 的 p 底端约为 y=212 → 215。November 左端从 x=852.5 移到 850，右端同为约 1072。标题从近蓝黑的 `#0f151a` 变为 `#131517`。
   - **Impact**: 两行字的下沿更低，第二行和日历之间的空白略少。
7. **[Schedule & venue rows] 月份更宽，定位针更窄** (`compare/s1-right-column-title.png`, `src/features/event/components/event-logistics.tsx:18`, `src/features/event/components/event-logistics.tsx:43`)
   - **Evidence**: NOV 宽约 17.5 → 20，定位针外轮廓宽 17 → 15，底尖更锐利。两块图标底框和右侧文字仍对齐。
   - **Impact**: 月份在小格里更满，定位针两侧留白稍多。
8. **[About Event] 加粗小标题更紧，链接下划线更深** (`compare/s1-right-column-about.png`, `src/features/event/components/event-about.tsx:37`, `src/features/event/components/event-about.tsx:50`)
   - **Evidence**: Rails 8 小标题同从 x=655 开始，文字宽约 355 → 345。正文换行一致，跨行链接从约 `#6d7378` 变为 `#64686c`，下划线从 `#e1e3e5` 变为 `#d3d5d8`。
   - **Impact**: 小标题末尾收短，正文中的链接更醒目。
9. **[Backdrop] 遮罩下的红色偏紫** (`compare/overview-screen-2.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 空白区为 `#ced0d1` → `#ced0d2`，但同一块封面红底在开窗前为 `#d9132d` → `#d9122e`，开窗后为 `#b58285` → `#ad7c85`。两图都能看清背景文字和封面边界。
   - **Impact**: 弹窗左侧大片红底从暖灰红变成偏冷的灰紫红。
10. **[Modal container] 底部投影更浅，左侧透色更少** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:39`, `src/features/registration/components/ticket-qr-dialog.tsx:40`)
   - **Evidence**: 两窗左上角均在 (586, 142)，宽 340，高约 432，圆角相同，均无可见关闭按钮。左侧内缘附近底色从 `#f7f0f0` 变成 `#f7f6f6`。沿 x=645，在 y=620 的阴影从 `#bfc1c2` 变为 `#caccce`，到 y=650 原图仍为 `#c3c5c7`，候选图已回到遮罩底色 `#ced0d2`。
   - **Impact**: 弹窗表面更均匀，下方阴影消散得更快。
11. **[QR frame] 虚线更稀，二维码更黑** (`compare/s2-modal.png`, `src/features/registration/components/ticket-qr-dialog.tsx:43`)
   - **Evidence**: 外框均为 284 × 276，二维码均为 200 × 200，距外框左右各 42、上下各 38。上边直线段由约 4 实线加 2 空隙变成 6 实线加 4 空隙。码块主色从 `#131517` 变为 `#000000`。
   - **Impact**: 边框从密集短划变成较疏的长划，码块对比更强。
12. **[Ticket details] 票面文字略轻，分隔点更方** (`compare/s2-modal.png`, `src/features/registration/components/ticket-qr-dialog.tsx:52`, `src/features/registration/components/ticket-qr-dialog.tsx:57`)
   - **Evidence**: 票面标题宽约 230 → 228，标题、Name、Email 及两项值的笔画略细。横向分隔线仍约每 4 一个点，原图为圆点，候选图为 2 × 2 的小方块。两列位置和邮箱省略位置一致。
   - **Impact**: 票面字重稍轻，分隔线的点更方正。

COUNTS: H=0 M=2 L=12
