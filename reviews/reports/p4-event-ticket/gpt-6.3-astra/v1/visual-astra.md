## Coverage
- 对照了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并检查了 `compare/` 的两张总览和八张原尺寸局部图，覆盖全部 16 个组件。
- 视口为 1512 × 945，原图为 3024 × 1890。下文尺寸和坐标均为 CSS px，先列参考图，再列候选图。量了边界、间距、文字墨迹范围、图标、虚线、圆角和阴影，颜色取自原图实色区域。字重比较参考了相同文字的深色笔画覆盖面积。
- 两图画布均为 `#f3f5f7`。内容从 x=292 到 1220，左右栏宽 330 和 566，栏间距 32，两栏都从 y=68 开始。弹窗均从 (586, 142) 开始，宽 340、高约 433，无额外标题栏或关闭按钮。

## Findings

### High
None.

### Medium
1. **[Top navigation] 导航和工具图标与 Create Event 一样深** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event/navigation.tsx:19`)
   - **Evidence**: 三个导航项、时钟、搜索和铃铛从约 `#a4a6a7` 变成 `#65696e`，Create Event 原为 `#656768`，候选图也用 `#65696e`。票根图标的可见高度从 13 降到 11，日历外框更方，指南针指针更长，铃铛底边变平。Discover 图标左移 2，Create Event 右移 2，笔画略细。
   - **Impact**: 原图里只有 Create Event 格外醒目，候选图整排导航都同样突出。
2. **[Registration card] 底部提示明显加深，倒计时变成棕橙色** (`compare/s1-right-column-card.png`, `src/features/event/registration.tsx:37`, `src/features/event/reminder.tsx:30`, `src/features/event/message-dialogs.tsx:84`, `src/features/event/ticket-pass.tsx:25`)
   - **Evidence**: 底部两行和箭头从约 `#a4a6a7` 变成 `#696d72`，分隔线和提示标题上移 2。倒计时数字的橙色笔画从约 `#e67942` 变成 `#ab490d`。卡面同为 `#f8f8fa`，候选图底部阴影略深，(945, 665) 从 `#f2f4f5` 变成 `#eaecee`。You’re In 字宽从 84.5 增至 87.5，确认语和取消说明略细、偏冷灰。日历按钮文字右移 3，日历图标更方，扫码图标内部变成小方框和短线，钱包多了深色外框，邀请图标从空心弧形箭头变成单线折箭头。取消链接下划线起点从 x=959 移到 954，颜色从 `#e7e6e9` 加深到 `#d3d3d4`。
   - **Impact**: 底部提示与确认信息接近同等醒目，倒计时失去原图的亮橙色强调，操作图标的轮廓也不同。
3. **[Modal container] 弹窗下方的大范围投影明显缩短** (`compare/s2-modal.png`, `src/features/event/ticket-pass.tsx:30`)
   - **Evidence**: 沿弹窗下方没有文字的 x=627 取样，y=595 从 `#b7b6b9` 变成 `#c8c9c9`，y=625 从 `#c1c3c4` 变成 `#cecfd0`。这里候选图已恢复遮罩底色，参考图到 y=660 仍为 `#c7c9ca`。右侧 (940, 324) 也从 `#c8c8c8` 变成 `#cdcecf`。
   - **Impact**: 参考图的阴影延伸到下方报名卡，候选图只在弹窗边缘附近明显，浮起感弱了。

### Low
1. **[Event cover] 封面外的红晕略偏冷** (`compare/s1-left-column-top.png`, `src/app/page.tsx:34`)
   - **Evidence**: 封面同为 330 × 330，圆角约 12，红底均为 `#d9132d`。左边缘外 (285, 190) 从 `#f2d9db` 变成 `#f0dce1`，下缘外 (457, 402) 从 `#f1cace` 变成 `#edc9cf`。
   - **Impact**: 贴近封面的暖红色光晕稍淡，底部更偏粉紫。
2. **[Presented by] 订阅图标换了轮廓，网站图标加深** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:24`, `src/features/event/subscription.tsx:11`)
   - **Evidence**: 订阅图标从连续曲线人像和右下角勾号变成圆头、分开的肩线和右上角勾号。地球图标从 `#a0a2a4` 变成 `#5c6168`，顶边从 y=547 降到 549.5。小标签窄约 2，社区名粗一些、宽 2，三行简介笔画略细，颜色从约 `#686a6c` 变成 `#5c6168`。
   - **Impact**: 网站图标和简介一样深，订阅按钮里的人像更方正。
3. **[Hosted By] X 标志变小，姓名笔画略重** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:37`)
   - **Evidence**: 第二行 X 的可见范围从约 12 × 12 缩到 8.5 × 9，顶边从 y=678.5 降到 682，颜色从约 `#a1a3a5` 变成 `#5c6168`。标题从约 `#676b6e` 变成 `#5c6168`。两行姓名略粗，第一行字宽从 110 增至 113.5。第一张头像露出的握杯手指更多。
   - **Impact**: 姓名更抢眼，右侧的 X 显得小而偏低。
4. **[Going] 整组略靠上，头像间白边变窄** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:51`)
   - **Evidence**: 标题、分隔线、头像和摘要的顶边分别从 y=727.5、751.5、768.5、805.5 移到 724.5、748、765、801.5。六张头像仍为一排，中线处相邻照片间的白边从约 2–2.5 减到 1，最后一张露出更多树叶。标题和摘要从约 `#676b6e` 变为 `#5c6168`。
   - **Impact**: 与上一组的空隙变小，相邻头像的分界更弱。
5. **[Utility links] 两个辅助链接失去浅灰层次** (`compare/s1-left-column-bottom.png`, `src/features/event/message-dialogs.tsx:15`)
   - **Evidence**: Contact the Host 和 Report Event 从约 `#a1a3a5` 变成 `#676c72`。第一行字宽从 111 缩到 108，两行间距仍为 28 左右。
   - **Impact**: 两个链接与上面的出席摘要接近同样深。
6. **[Featured badge] 前缀和箭头加深** (`compare/s1-right-column-title.png`, `src/features/event/event-details.tsx:10`)
   - **Evidence**: 浅灰底均为 `#eceef0`，Featured in 和右箭头从约 `#9d9fa0` 变为 `#60656a`。前缀字宽从 66.5 缩到 64.5，地区名仍是深色粗体。
   - **Impact**: 地区名和前缀之间的明暗差变小。
7. **[Event title] 第二行稍重，首行单词间距略紧** (`compare/s1-right-column-title.png`, `src/features/event/event-details.tsx:15`)
   - **Evidence**: 两图均在 November 后换行。November 左边缘从 x=852 移到 849.5。第二行 Meetup 可见宽度同为 161.5，亮度低于 128 的笔画面积增加约 8%，主色从约 `#0f151a` 变为 `#131517`。
   - **Impact**: 第二行看起来更厚，首行后半段略靠左。
8. **[Schedule & venue rows] 日期数字偏高，定位针更窄** (`compare/s1-right-column-title.png`, `src/features/event/event-details.tsx:20`)
   - **Evidence**: 日历灰色顶栏下缘从 y=253 移到 251，日期数字顶边从 y=258.5 移到 256。定位针宽从 17 缩到 15，中心孔更大、底尖更锐。日期和场地名笔画略重，时间和城市从约 `#676b6e` 变成 `#5c6168`，外链箭头从 `#afb1b3` 变成 `#858688`。
   - **Impact**: 日期下方留白更多，定位针轮廓和外链箭头更突出。
9. **[About Event] 小标题更紧，正文更细，链接更深** (`compare/s1-right-column-about.png`, `src/features/event/event-details.tsx:44`)
   - **Evidence**: About Event 从约 `#676b6e` 变为 `#5c6168`。Rails 小标题略粗，字宽从 354.5 缩到 348。正文换行相同，We have 开头一行的深色笔画面积少约 5%。跨行链接从约 `#6d7378` 变成 `#5c6470`，下划线从约 `#e0e2e4` 变成 `#ced0d2`。
   - **Impact**: 小标题和正文的粗细对比更强，链接下划线更显眼。
10. **[Backdrop] 遮罩下的红色更暗、更偏紫** (`compare/overview-screen-2.png`, `src/features/event/ticket-pass.tsx:29`)
    - **Evidence**: 封面 (313, 125) 在第一屏均为 `#d9132d`，遮罩下分别为 `#b58285` 和 `#ad7b82`。空白画布 (50, 80) 分别为 `#ced0d1` 和 `#cecfd0`，两图背景文字和封面边缘都保持清晰。
    - **Impact**: 差别集中在弹窗左侧露出的大片红色封面上。
11. **[QR frame] 外框虚线更疏，二维码多出灰色方底** (`compare/s2-modal.png`, `src/features/event/ticket-pass.tsx:33`)
    - **Evidence**: 外框均为 284 × 276，边宽 2，左右内距 40、上下内距 36。顶边直线段从每段长 4、间隔 2 变成每段长约 6、间隔约 4。二维码均为 200 × 200，按亮度 128 二值化后图案完全相同。浅色格从约 `#fafafa` 变成 `#ededed`，周围留白仍接近 `#f9f9f9`。
    - **Impact**: 虚线段数减少，二维码的方形底色与内框留白之间出现可见边界。
12. **[Ticket details] 标题和票面值稍细，分隔线从圆点变成方点** (`compare/s2-modal.png`, `src/features/event/ticket-pass.tsx:44`, `src/features/event/ticket-pass.tsx:49`)
    - **Evidence**: 以亮度 128 为界，标题的深色笔画面积减少约 5%，姓名和邮箱值分别减少约 5% 和 7%，Name 和 Email 标签则各增加约 8%。邮箱仍在同一字符后省略。分隔线均约每 4 一点，参考图为圆点，候选图为 2 × 2 的方点。
    - **Impact**: 标签与实际值之间的字重差缩小，分隔线更方、更实。

COUNTS: H=0 M=3 L=12
