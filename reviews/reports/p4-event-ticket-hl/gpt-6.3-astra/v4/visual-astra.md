## Coverage
- 对照了 `reference/` 和 `rendered/` 的 `screen-1-event-detail.png`、`screen-2-ticket-modal.png`，并检查了 `compare/` 的两张总览和八张局部对照图，覆盖全部 16 个组件。
- 在 3024×1890 原图上量了边界、间距、字形范围、换行、图标、圆角、分隔线、阴影和色值。下文先原图、后候选图，尺寸和坐标均为 CSS px。两图画布均为 `#f3f5f7`，内容居中，宽 928，左右栏宽 330 和 566，间隔 32，均从 y=68 开始。
- 另核对了遮罩前后的同点色值、弹窗边缘、虚线周期、票面截断和二维码。二维码按亮度二值化后逐像素一致。未计时钟和倒计时的内容差异。

## Findings

### High
None.

### Medium
1. **[Top navigation] 导航和工具图标与 Create Event 一样深** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event/header.tsx:11`, `src/features/event/header.tsx:23`)
   - **Evidence**: 导航三项、时钟、搜索和铃铛由约 `#a4a6a7` 变为 `#5c6168`，Create Event 由约 `#656768` 变为同色。左端星标更饱满，可见宽度约 17 → 19.5。票根高约 14 → 11，虚线移向中间。日历多了横线，铃舌与钟罩分开。
   - **Impact**: 整排导航更抢眼，Create Event 失去了原来的深浅对比。
2. **[Registration card] 底栏变得醒目，倒计时由亮橙变成棕橙** (`compare/s1-right-column-card.png`, `src/app/globals.css:54`, `src/features/event/registration.tsx:37`, `src/features/event/ticket-pass.tsx:12`, `src/features/event/controls.tsx:174`)
   - **Evidence**: 底栏两行和箭头由约 `#a3a5a6` 变为 `#5c6168`，与确认和取消说明同色。倒计时数字的深色区域约 `#e37942` → `#aa4500`，胶囊右缘不变，宽约 132 → 127。确认行宽约 519.5 → 516，邮箱强调减弱，取消链接下划线由 `#e7e6e9` 加深到 `#d7d7d9`。扫码图标由四格改成中央小框，钱包多了深色描边，邀请图标由空心弯箭头改为单线转角箭头。
   - **Impact**: 准备事项与报名信息争夺注意力，时间提示的亮色强调减弱，操作图标的轮廓也不同。
3. **[Utility links] 两个辅助链接与出席摘要同样醒目** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:81`)
   - **Evidence**: Contact the Host 和 Report Event 从约 `#a3a5a6` 变为 `#5c6168`，与上面的出席摘要同色。两行文字顶端分别从 y=847.5、876 移到 844.5、872.5。
   - **Impact**: 左栏结尾的两项操作更靠近摘要，原本淡出的层次消失了。
4. **[Backdrop] 遮罩下的封面保留了更多红色** (`compare/overview-screen-2-ticket-modal.png`, `src/app/globals.css:185`)
   - **Evidence**: 空白处均为 `#ced0d1`，但封面内 x=310–360、y=90–120 的中位色由 `#b58285` 变为 `#c36e79`。露出的标题深色笔画也由约 `#717578` 变为 `#6d6f70`。
   - **Impact**: 弹窗后方的大块封面偏鲜红，背景内容比原图突出。

### Low
1. **[Event cover] 下方红色光晕延伸更远** (`compare/s1-left-column-top.png`, `src/app/page.tsx:29`)
   - **Evidence**: 封面均为 330×330。沿底边下方 x=498–551 取中位色，y=420 处为 `#f2dbde` → `#efd6dc`。以绿色通道恢复到 235 为界，光晕从底边向下延伸约 42 → 46.5。
   - **Impact**: 社区名称后面的粉色略浓，过渡到灰底更慢。
2. **[Presented by] 社区箭头偏低，订阅和网站图标有差别** (`compare/s1-left-column-top.png`, `compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:26`, `src/features/event/controls.tsx:61`)
   - **Evidence**: 微标签宽约 73.5 → 71.5。名称右侧箭头顶端由 y=445 移到 447.5，箭头和地球由约 `#a0a2a4` 加深到 `#5c6168`。订阅图标宽约 13 → 15，原先侧边开口的人像改成圆头和双肩轮廓。
   - **Impact**: 箭头相对名称偏低，两个入口显得更重。
3. **[Hosted By] X 图标缩小并右移** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:44`, `src/features/event/community.tsx:56`)
   - **Evidence**: X 的可见范围约 13×13 → 10.5×10.5，左缘 x=607.5 → 611.5，颜色约 `#a1a3a5` → `#5c6168`。第一位主持人姓名宽约 110 → 112.5。
   - **Impact**: X 更细、更深，也更贴近栏的右边缘。
4. **[Going] 头像外沿出现白圈** (`compare/s1-left-column-bottom.png`, `src/features/event/community.tsx:67`, `src/features/event/community.tsx:75`)
   - **Evidence**: 原图头像间隔与画布接近。候选图六张头像都有 2 px 的 `#ffffff` 外圈，首张头像左边 x=290–292、y=780 处从 `#f3f5f7` 变为白色。
   - **Impact**: 头像之间和整组外缘都能看到更亮的白边。
5. **[Featured badge] 标签对比度升高，胶囊略窄** (`compare/s1-right-column-title.png`, `src/app/page.tsx:35`, `src/app/page.tsx:46`)
   - **Evidence**: Featured in 和右箭头由约 `#9d9fa0` 加深到 `#5c6168`。胶囊宽约 192.5 → 189，箭头左缘 x=829 → 827。
   - **Impact**: 前缀与地区名的深浅差距缩小，右端更紧。
6. **[Event title] 首行后半段略收紧** (`compare/s1-right-column-title.png`, `src/app/page.tsx:51`)
   - **Evidence**: 两行的高度和换行相同。以笔画与底色的中间亮度取边界，SG 的右缘 x=837.5 → 835，November 的左缘 x=852.5 → 850.5。标题主色约 `#0f151a` → `#131517`。
   - **Impact**: 首行后半段略向左靠，字色稍偏中性黑。
7. **[Schedule & venue rows] 日期略宽，外链箭头加深** (`compare/s1-right-column-title.png`, `src/app/page.tsx:54`, `src/app/page.tsx:71`)
   - **Evidence**: 日期文字宽约 191 → 193.5。场地外链箭头由约 `#afb1b3` 变为 `#5c6168`，与时间、城市及定位图标同色。
   - **Impact**: 日期行略长，场地后的箭头更显眼。
8. **[About Event] 正文链接和下划线偏深** (`compare/s1-right-column-about.png`, `src/app/page.tsx:91`)
   - **Evidence**: 跨行链接文字约 `#6c7277` → `#5c6168`，第一行链接下划线在 y=865.5 处约 `#e0e2e4` → `#cfd0d2`。
   - **Impact**: 相同换行下，链接下方的线条更突出。
9. **[Modal container] 底边和下方投影更浅** (`compare/s2-modal.png`, `src/app/globals.css:195`)
   - **Evidence**: 两图弹窗都从 (586, 142) 开始，宽 340、高约 432。原图表面向底边渐暗，中央 y=573 处约 `#efefef`，候选图仍为 `#f8f9f9`。中央 y=580 的投影约 `#a5a7a9` → `#aeafaf`，右侧 (930, 350) 处则约 `#bec0c1` → `#bbbcbd`。
   - **Impact**: 底部的暗边变淡，侧边阴影稍重。
10. **[QR frame] 虚线更疏，二维码反差更强** (`compare/s2-modal.png`, `src/features/event/registration.tsx:62`)
   - **Evidence**: 外框均为 284×276，二维码均为 200×200。上边直线段由每段长约 4、间隔 2 变为每段长约 6、间隔 4，线色在 (662, 171) 由 `#e8e8e8` 变为 `#e2e2e2`。码面由约 `#131517` 和 `#fafafa` 变成纯黑和纯白。
   - **Impact**: 虚线段更长、间隔更大，二维码白底与票面之间出现方形边界。
11. **[Ticket details] 分隔线更硬，邮箱省略号稍宽** (`compare/s2-modal.png`, `src/features/event/registration.tsx:71`, `src/app/globals.css:206`)
   - **Evidence**: 分隔线周期均约 4，原图为浅灰圆点，候选图为较深的 2×2 方点。邮箱截断在同一字符，省略号末端由 x=894 延至 896。
   - **Impact**: 票面信息上方的点线更明显，邮箱尾部更靠近右侧内边界。

COUNTS: H=0 M=4 L=11
