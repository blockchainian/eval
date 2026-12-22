## Coverage
- 逐对比较了 `reference/` 和 `rendered/` 下的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并核对了 `compare/` 的两张全览和八张局部图。
- 在 3024 × 1890 原图上量取边界、间距、圆角、文字占宽、换行、分隔线和阴影，采样底色、文字及遮罩。下文按原图 → 候选图排列，尺寸与坐标均为 CSS px，原点在视口左上角，色值为代表性像素。文字尺寸指可见字形，非推算的字号。

## Findings

### High
None.

### Medium
1. **[Page layout] 两栏整体加宽，起点偏低** (`compare/overview-screen-1-event-detail.png`, `src/app/page.tsx:38`)
   - **Evidence**: 画布同为 #F3F5F7，内容都以 x=756 居中。左右边界从 292–1220 变为 276–1236，总宽 928 → 960。左栏宽均为 330，栏距 32 → 40，右栏宽 566 → 590。两栏顶部 y=68 → 88。
   - **Impact**: 两侧留白各少 16，封面和右栏一起下移 20。
2. **[Top navigation] 导航脱离内容左边线，文字和图标加深** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/site-header.tsx:21`)
   - **Evidence**: 星标中心 x=26 → 34。Events、Calendars、Discover 图标起点约为 293、381、492 → 71、162、276。原图三项均为浅灰，约 #A3A5A6，候选 Events 为 #131517，另两项约 #5C6168。票根、日历和铃铛的轮廓也不同。时钟、Create Event、搜索和通知起点分别左移约 38、29、17、6，颜色都更深。头像直径 24 → 28，整行中心 y=26 → 28。
   - **Impact**: 导航紧挨星标，Events 和 Create Event 比原图醒目，右侧控件间距更宽。
3. **[Presented by] 订阅图标变成单勾，介绍文字重新换行** (`compare/s1-left-column-top.png`, `src/features/community/presented-by-section.tsx:19`, `src/features/community/subscription-toggle.tsx:53`)
   - **Evidence**: 社区标志 32 → 36，微标和名称距栏左边 45 → 49。名称略细，末尾箭头距栏左边约 182 → 187。订阅圆钮直径 30 → 36，人像加勾变为单勾。简介行距 21 → 23，首行末尾从 “Join us” 变为 “Join”，末行多了 “make”。地球图标距末行约 16 → 21，颜色约 #A0A2A4 → #525252。
   - **Impact**: 订阅状态的图形不同，介绍区更松，网站入口更突出。
4. **[Hosted By] 分隔线移到标题上方，头像放大** (`compare/s1-left-column-bottom.png`, `src/features/event/hosted-by-section.tsx:8`)
   - **Evidence**: 原图横线在标题下方约 11，候选在标题上方约 21。标题底到第一张头像的距离约 28 → 14。头像直径 24 → 28，两行中心距 38 → 36。姓名距栏左边约 32 → 38，字重略轻。X 从约 #A1A3A5 加深到 #525252。
   - **Impact**: 标题与名单贴得更近，头像和 X 更抢眼。
5. **[Going] 头像重叠减少，整排明显变长** (`compare/s1-left-column-bottom.png`, `src/features/event/going-section.tsx:6`)
   - **Evidence**: 分隔线从标题下约 11 移到标题上约 21。标题底到头像约 28 → 14。六张头像直径 24 → 32，中心间距约 14 → 24，整排宽 95 → 152。摘要仍为一行，占宽约 223 → 230，灰色约 #676B6E → #5C6168。
   - **Impact**: 头像从紧密叠放变为大半张脸可见，整排占左栏的比例从约三成增至近一半。
6. **[Utility links] 两条链接加深，行距拉大** (`compare/s1-left-column-bottom.png`, `src/app/page.tsx:78`, `src/components/ui/button.tsx:16`)
   - **Evidence**: Contact the Host 和 Report Event 从约 #A3A5A6 变为 #525252。摘要底到首条链接约 29 → 35，两条文字起点间距约 28 → 36。
   - **Impact**: 两条辅助链接接近正文的醒目程度。候选图底边只露出 Report Event 的上半部。
7. **[Event title] 两行主标题压成一行** (`compare/s1-right-column-title.png`, `src/features/event/event-heading.tsx:31`)
   - **Evidence**: “Ruby SG November” 占宽约 415 → 393，大写字母可见高度约 35 → 33，字形略紧，仍为粗体。原图 “Meetup” 单独占第二行，候选全标题一行约 558。标题可见总高约 99 → 42。
   - **Impact**: 标题失去第二行的强调。即使栏顶更低，日期和报名卡的起点仍比原图高约 37。
8. **[Registration card] 按钮增大，底部提醒从淡灰变成深色** (`compare/s1-right-column-card.png`, `src/features/registration/registration-card.tsx:29`, `src/features/registration/reminder-dialog.tsx:62`)
   - **Evidence**: 卡高约 300 → 314，底色同为 #F8F8FA，圆角约 12 → 16，底部柔影变成清晰细边。头像直径 40 → 44。倒计时约 132 × 26 → 149 × 30，浅灰底变成白底描边，橙色更暗。You're In 占宽约 85 → 80，字重更轻。确认邮件地址和取消链接由灰色变成近黑色，链接下划线更深。操作按钮高 30 → 36，底色约 #F0EFF2 → #EAEAEB，文字约 #606264 → #262626。扫码框变成二维码图样，钱包图标更大，邀请弯箭头变成向上分享图标。按钮底到取消文字约 17 → 26。页脚分隔线从两侧各缩进约 18 变为通栏，页脚高约 81 → 66。提醒标题占宽约 178 → 157，原先约 #A4A6A7 的标题、摘要和箭头改为 #131517 与 #5C6168。
   - **Impact**: 操作区更高、更重，底部提醒更紧凑，和报名状态一样显眼。
9. **[About Event] 分隔线换边，小标题与说明分开** (`compare/s1-right-column-about.png`, `src/features/event/about-section.tsx:6`)
   - **Evidence**: 横线从标题下方约 14 移至上方约 25，首段距标题底约 35 → 26。正文略细，第二段占宽约 448 → 470，连续行距 24 → 26。粗体小标题占宽约 355 → 389，距下一行说明约 9 → 26。链接由约 #6C7277 变成 #131517，下划线加深。底部可见段落首行由 “demonstration,” 提前到 “exciting” 结束。
   - **Impact**: 小标题更突出，与讲者说明拉开距离，正文换行和链接强调方式都变了。
10. **[Backdrop] 遮罩更暗，背景多了模糊** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:22`)
   - **Evidence**: 两图空白画布由同一底色分别变为 #CED0D1 和 #B6B8B9。封面红色在遮罩下约为 #B58285 → #A30D22。沿 y=221 横切封面左边缘，原图颜色在约 1 内切换，候选过渡约 8，与候选的 25% 黑色遮罩和 2 px 模糊相符。
   - **Impact**: 原图背景偏灰、文字轮廓清楚。候选背景更暗，红色仍浓，导航和正文都明显发虚。
11. **[Modal container] 弹窗下移，右上角多了关闭按钮** (`compare/overview-screen-2-ticket-modal.png`, `compare/s2-modal.png`, `src/components/ui/dialog.tsx:41`, `src/features/ticket/ticket-pass-dialog.tsx:37`)
   - **Evidence**: 弹窗水平中心均为 x=756。外框约 340 × 432.5 → 352 × 445，顶边 y=142 → 250.5，底边 y=574.5 → 695.5。原图顶部直接留白 28 后进入二维码框，候选留白 56，右上多了 ×。原图表面约 #F8F8F8，左上透出浅粉，候选为纯白。距底边 55、距左边 40 处，阴影相对各自空白背景的绿色通道降幅约 12 → 1。
   - **Impact**: 票券从视口偏上位置移到正中，原图较长的下投影变短，顶部多了一块操作空间。
12. **[QR frame] 虚线框收窄，码周围留白减少** (`compare/s2-modal.png`, `src/features/ticket/ticket-pass-dialog.tsx:40`)
   - **Evidence**: 二维码均为 200 × 200。虚线框 284 × 276 → 250 × 250，码到框外沿的左右距离 42 → 25，上下距离 38 → 25。虚线约 2 → 1，颜色约 #E7E7E7 → #DCDDDD。码色约 #131517 → #000000，底色由近白变纯白。
   - **Impact**: 原图宽松的矩形框变为紧凑方框，码在框内占比更大。
13. **[Ticket details] 标题改为居中，邮箱列明显加宽** (`compare/s2-modal.png`, `src/features/ticket/ticket-pass-dialog.tsx:52`)
   - **Evidence**: 标题原与二维码框左边对齐，距弹窗左边约 29，候选居中，左距约 63。标题底到分隔线约 16 → 25。通栏点线变成两端各缩进 20 的细虚线。Name 和 Email 距弹窗左边分别约 28、174 → 20、123。标签由近黑变为 #5C6168，值变小，姓名占宽约 78 → 70。邮箱可见宽度约 134 → 207，原图在用户名中段截断，候选显示到域名末段才省略。
   - **Impact**: 标题不再与姓名共用左边线，底部接近等宽的两列变成窄姓名列和宽邮箱列。

### Low
1. **[Event cover] 圆角更大，底部红光更淡** (`compare/s1-left-column-top.png`, `src/features/event/event-cover.tsx:12`)
   - **Evidence**: 封面同为 330 × 330，圆角约 12 → 16。距左边 300、底边下方 10 处，光晕约 #F1D1D5 → #F2EEF1，底边中点下方 12 处约 #F1D1D5 → #F0DCE1。白色标志和字边稍软。
   - **Impact**: 原图底边两角都有粉红光，候选光晕更集中在中间。
2. **[Featured badge] 圆角矩形改为带边框的胶囊** (`compare/s1-right-column-title.png`, `src/features/event/event-heading.tsx:15`)
   - **Evidence**: 徽章约 193 × 28 → 204 × 30，浅灰底多了 #DCDCE0 描边。18 的绿色圆角方图标变为同直径圆形。Featured in 与箭头从约 #9D9FA0 加深到 #5C6168，Singapore 字重略轻，箭头距左边约 176 → 186。
   - **Impact**: 徽章轮廓更明显，地区名与前缀的强调差距缩小。
3. **[Schedule & venue rows] 方块边线和外链箭头加深** (`compare/s1-right-column-title.png`, `src/features/event/event-heading.tsx:38`)
   - **Evidence**: 两个方块仍为 40 × 40，边线约 #E6E8EA → #D4D4D4。月份占宽约 18 → 21，定位针宽约 17 → 15。两行中心距 58 → 60。日期和地点字重略轻，日期占宽约 191 → 202，时间占宽约 174 → 181，次行灰色略深。外链箭头约 #A6AAAB → #5C6168。
   - **Impact**: 图标边界和外链更显眼，主次文字的对比略弱。

COUNTS: H=0 M=13 L=3
