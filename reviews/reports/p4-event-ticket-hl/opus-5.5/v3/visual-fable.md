## Coverage
- 对比了 `compare/` 下全部 10 张图：两张 overview、`s1-header-left`、`s1-header-right`、`s1-left-column-top`、`s1-left-column-bottom`、`s1-right-column-title`、`s1-right-column-card`、`s1-right-column-about`、`s2-modal`。
- 用 Pillow 在 `reference/` 和 `rendered/` 的 3024×1890 原图上测量，脚本在 `.scratch/m.py`。测了每个组件的包围盒、文字行的位置和宽度、最深像素颜色、卡片和弹窗的边缘剖面、封面光晕范围、遮罩下的颜色。数值都是 CSS px，颜色是 RGB。
- 没有可报差异的组件：
  - Page layout：画布都是 (243,245,247)，左栏 x 292–622，右栏 x 654–1220，两栏都从 y 68 开始。
  - Event cover：都是 330×330，位置和圆角一致，光晕范围相差不到 4 px。
  - Going：各项偏移都不到 2 px。
  - Utility links：位置和尺寸一致，只有颜色偏深，根因是全局 tertiary 颜色，按合并规则记在 Top navigation 下。

## Findings

### High
None.

### Medium
1. **[Top navigation] 整体颜色偏深，右侧一组整体左移** (`compare/s1-header-right.png`, `compare/s1-header-left.png`, `src/app/globals.css:10`, `src/features/site-header/components/site-header.tsx:32`)
   - **Evidence**:
     - 颜色：导航项文字和图标、时钟、搜索、铃铛在原图是 (152,154,156)，候选是 (103,108,116)；品牌标记是 (152,154,156) 对 (109,113,121)。根因是 `--text-tertiary: #676c74`。同一个颜色还让 Presented by 的箭头和地球图标、X 图标、Featured in 文字、外链箭头、Contact the Host / Report Event、卡片底部 Get Ready 行都从约 (152,154,156) 变成 (103,108,116)，这些组件下不再重复。
     - 位置：时钟左边缘 1178.5 → 1157，右边缘 1290.5 → 1273；Create Event 左边缘 1307.5 → 1290.5，左移 17；搜索 1408.5 → 1396.5，左移 12；铃铛 1441 → 1436.5，左移 4.5；头像不变，都在 1472。图标间距从约 17 变成 20.5–25。
     - 品牌标记：原图是细长四角星，18×19，左边缘 x 17；候选是粗短的十字星，17×17，左边缘 x 19.5。
     - Events 图标：原图 16×14，候选是另一个票券图形，15×11。Discover 右移 2 px。铃铛 15×17 对 14.5×15。
   - **Impact**: 导航从很淡的灰变成明显更深的灰，在页面上更抢眼；右上角时钟和 Create Event 比原图靠左约 17–21 px，不用并排也能看出这一组更松散。

### Low
1. **[Presented by] 描述换行不同，订阅图标不同** (`compare/s1-left-column-top.png`, `src/features/event-detail/components/community-section.tsx:29`, `src/features/event-detail/components/subscribe-toggle.tsx:3`)
   - **Evidence**:
     - 描述三行的宽度：原图 328 / 309 / 78，候选 311.5 / 291 / 117.5。第一行原图断在 “Join us”，候选断在 “Join”。字高一样，候选字距略宽。
     - 订阅按钮都是 40×32 的区域，图标不同：原图是 13×14 的人像加波浪线，颜色 (88,85,86)；候选是 15×14 的人像加对勾，颜色 (22,21,23)。
     - “Presented by” 标签宽 80 对 74，低 1 px。社群名后的箭头左边缘 475 对 471。地球图标 x 294.5 对 292.5。
   - **Impact**: 描述每行的断词和原图不一样，订阅图标更黑、图形也不同，并排才看得出。
2. **[Hosted By] 标题和分割线偏低，X 图标更大** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/event-hosts.tsx:16`, `src/features/event-detail/components/event-hosts.tsx:39`)
   - **Evidence**:
     - 标题顶部 597.5 对 593.5，低 4 px；分割线 y 621 对 617.5，低 3.5 px；主持人行的位置不变，所以标题到第一行的间距少了约 4 px。
     - 主持人名字左边缘 326.5 对 324.5，头像到名字的间距 10 对 8。
     - X 图标 15×14 对 13×13，右边缘 617.5 对 620.5，没有贴到栏右边。
     - 头像 24×24 对 24.5×26，原图外圈多约 1 px。
   - **Impact**: 标题区域略往下挤，X 图标更大并离右边缘 3 px。
3. **[Featured badge] 药丸更宽，图标更大** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-summary.tsx:12`)
   - **Evidence**: 药丸宽 204 对 196，高都是 32；图标 20×20 对 18×18；箭头左边缘 835.5 对 829，离文字远 6.5 px；填充色 (236,238,240) 对 (236,238,242)。
   - **Impact**: 徽章比原图宽 8 px，右侧箭头更松。
4. **[Event title] 字略大，行距更紧，位置偏高** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-summary.tsx:21`)
   - **Evidence**: 大写字高 35 对 34；第一行宽 424.5 对 415，第二行 164.5 对 161.5；第一行大写顶部 y 111 对 115，第二行 164 对 170，行距 53 对 55；颜色 (19,21,23) 对 (2,8,13)。断行相同。
   - **Impact**: 标题略大略宽，整体高 4–6 px，并让下面的日期行、注册卡和 About 区跟着上移 4–8 px。
5. **[Schedule & venue rows] 副文字贴得更近，图钉图标偏小** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-summary.tsx:40`, `src/features/event-detail/components/event-summary.tsx:53`)
   - **Evidence**:
     - 主副文字的行距 20.5 对 24：日期行主文字顶部 233 对 240，副文字 253.5 对 264；地点行主文字 293 对 298，副文字 313.5 对 322。扣掉标题带来的约 5 px 上移，副文字自身还高 3–5 px。
     - 图钉图标 15×18 对 17×20。NOV 标签 19.5×6 对 17.5×5。
     - 外链箭头左边缘 787 对 784.5。主文字宽 194 对 191。
   - **Impact**: 两行的主副文字更挤，图钉略小。
6. **[Registration card] 倒计时颜色、按钮图标和卡片边框不同** (`compare/s1-right-column-card.png`, `src/app/globals.css:13`, `src/features/registration/components/ticket-dialog.tsx:25`, `src/features/registration/components/registration-card.tsx:105`)
   - **Evidence**:
     - 倒计时强调色 (173,76,14) 对 (233,109,35)，原图是亮橙，候选是暗橙褐。药丸填充 (239,241,243) 对 (243,243,245)，宽 134 对 132。
     - 图标：二维码按钮原图是四格二维码图形，候选是扫描框；钱包按钮原图是浅色彩条卡片，候选带深色描边；Invite a Friend 原图是空心分享箭头，候选是细线转发箭头。
     - 卡片边框：原图是柔和阴影线加 1 px 白色内高光 (252,251,254)，候选是 1 px 实线 (230,230,232)。卡片高 305.5 对 300.5。
     - 确认文案宽 506.5 对 519.5，字略小；邮箱颜色 (58,62,67) 对 (93,97,101)，更深。
     - “You're In” 宽 89.5 对 84.5，候选是直撇号，原图是弯撇号。
     - 按钮宽 152 / 138 对 149 / 135，按钮文字 (62,66,72) 对 (85,86,90)。
     - 底部一行：文字左边缘 673.5 对 671.5，分割线宽 528 对 532.5，箭头 x 1190 对 1192.5。
     - 卡片内各行相对卡片顶部偏低 2–5 px。
   - **Impact**: 卡片结构和层级一致，但倒计时颜色发暗，三个按钮图标和原图不是同一套，边框更硬。
7. **[About Event] 小标题更粗，正文字距更窄** (`compare/s1-right-column-about.png`, `src/features/event-detail/components/event-about.tsx:20`, `src/features/event-detail/components/event-about.tsx:45`)
   - **Evidence**: “Build and deploy a Rails 8 app in under 30 mins” 笔画明显更粗，宽 348.5 对 356；正文第二行宽 440 对 448，带链接那行 443 对 451.5，约窄 1.8%；正文颜色 (19,21,23) 对约 (3,8,11)。视口内断行相同，整段因标题上移高 4 px。
   - **Impact**: 加粗小标题比原图更重，正文略窄。
8. **[Backdrop] 遮罩更不透，页面内容更发白** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 空白画布在遮罩下相同，原图 (206,208,209)，候选 (206,209,209)。深色文字在遮罩下 (129,132,133) 对 (103,105,107)。封面红色在遮罩下 (197,131,141) 对 (181,130,133)。
   - **Impact**: 弹窗后面的文字更淡，封面偏粉，原图更暗更灰。
9. **[Modal container] 略高，底色更白** (`compare/s2-modal.png`, `src/features/registration/components/ticket-dialog.tsx:30`)
   - **Evidence**: 都是 x 586–926、顶部 y 142、宽 340；高 435 对 432.5。底色 (252,253,253) 对 (248,248,248)，原图靠近封面的左上角透出粉色 (246,239,241)。底边下方第一圈阴影 (176,179,179) 对 (154,154,154)，候选更浅。圆角一致。
   - **Impact**: 弹窗高 2.5 px，表面更白更实，底边阴影略淡。
10. **[QR frame] 虚线更长更疏，框内有灰底** (`compare/s2-modal.png`, `src/features/registration/components/ticket-dialog.tsx:32`)
    - **Evidence**: 框的位置和大小一致，x 614–898，y 约 171–445；二维码都是 200×200，顶部 y 207 对 208。虚线候选约 6 实 4 空，原图约 4 实 2 空。候选框内是 (247,247,247)，比弹窗底色 (252,253,253) 深；原图框内和弹窗底色相同。二维码深色 (0,0,0) 对 (8,10,11)。
    - **Impact**: 虚线边框看起来更粗疏，框内多出一层浅灰底，二维码带白色方块底。
11. **[Ticket details] 标签和值偏低，分割线点形不同** (`compare/s2-modal.png`, `src/features/registration/components/ticket-dialog.tsx:46`, `src/features/registration/components/ticket-dialog.tsx:47`)
    - **Evidence**: Name / Email 标签顶部 y 521 对 519.5；值顶部 543 对 540，低 3 px；Email 列左边缘 759 对 761。分割线候选是 2 px 高的方点，2 实 2 空，颜色 (229,229,229)；原图是约 3.5 px 高的圆点，周期约 4 px，颜色 (222,222,222)。标题宽 234.5 对 230。文字颜色 (19,21,23) 对约 (8,8,8)。邮箱截断位置相同。
    - **Impact**: 底部两行比原图低 1.5–3 px，分割线更细更硬。

COUNTS: H=0 M=1 L=11
