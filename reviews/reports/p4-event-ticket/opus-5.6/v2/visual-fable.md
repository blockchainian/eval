## Coverage
- 比对了 `reference/` 与 `rendered/` 两屏全分辨率原图（3024×1890），并逐张看了 `compare/` 下 10 张对比图；`src/` 只用来定位行号。
- 用 Pillow + numpy 量了：画布底色；两栏左右边界、栏距、栏顶；各元素行的 y 位置和高度；文字墨迹的宽、高和色值；头像、图标、按钮、药丸、日期块尺寸；封面圆角和光晕取样；卡片边界、分隔线位置；遮罩下的画布和封面色值；弹窗边界和中心；QR 框和 QR 码尺寸。数值都是 CSS px（图像像素 ÷ 2）。
- 没算进去：时钟和倒计时文案、视口以下的内容、小于 2px 的差异、字体光栅化差异。

## Findings

### High
None.

### Medium
1. **[Page layout] 内容区更宽、栏距近一倍、整体下移 20px** (`compare/overview-screen-1.png`, `src/app/page.tsx:38`)
   - **Evidence**: 画布色一致（#f3f5f7）。内容区：参考 x 292–1220（宽 928），候选 266–1246（宽 980，+52）。左栏都是 330 宽，起点 292 → 266（−26）。栏距 32 → 60（+28）。右栏 654–1220（566）→ 656–1246（590，+24）。两栏顶边 y 68 → 88（+20，来自 `h-14` 的 header 加 `md:pt-8`，`src/features/navigation/components/site-header.tsx:18`）。
   - **Impact**: 整页比参考宽，两栏离得更开，所有内容比参考低 20px。

2. **[Top navigation] 导航项没对齐内容栏，颜色偏深，头像偏大** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/components/site-header.tsx:19`)
   - **Evidence**:
     - Events / Calendars / Discover 紧跟品牌标左对齐：Events 图标 x 82.5，参考是 292（和左栏左边对齐），差 210px。
     - 参考三项同为浅灰 #9a9a9c；候选 Events 是激活态近黑 #121416（`navigation-links.ts:11`），另两项 #5c6168。
     - 品牌星 #989a9c → #5c6168，x 17 → 25。时钟 #989a9c → #5c6168。Create Event #585a5c → #131517。搜索、铃铛 #999b9d → #515151。
     - 头像直径 24 → 32（+33%，`site-header.tsx:73`）。
     - 右侧各项间距：参考约 17，候选 19–29；右边距 16.5 → 20.5。
     - Events 图标轮廓不同：参考是圆角票券描边（16×14），候选是 lucide Ticket（15×11）。
     - 文字垂直中心 y 26 → 28。
   - **Impact**: 导航项挤在左上角，整条导航比参考黑、重，头像明显大一圈。

3. **[Presented by] Logo 和订阅按钮偏大，订阅图标换了，描述折行不同** (`compare/s1-left-column-top.png`, `src/features/community/components/community-card.tsx:15`)
   - **Evidence**:
     - Logo 32×32 → 40×40（+25%）。
     - 社区名：参考墨迹宽 127.5（约 16px medium），候选 115.5（14px semibold，`community-card.tsx:24`）。
     - 订阅按钮：参考是 30px 圆加“人像带勾”图标；候选是 36px 圆（+20%）加单个对勾（`subscribe-button.tsx:46`）。
     - 描述折行：参考“…Join us / every month … make / new friends.”，候选“…Join / us every month … Ruby and / make new friends.”；行距 21 → 23（`community-card.tsx:37`）。
     - 地球图标 #989a9c → #5b6067；离描述 15.5 → 20。
   - **Impact**: 这一块比参考高、重，订阅按钮看起来是另一个控件。

4. **[Hosted By] 分隔线位置反了，头像偏大，姓名偏小** (`compare/s1-left-column-bottom.png`, `src/components/ui/section.tsx:13`)
   - **Evidence**:
     - 参考的分隔线在标题下面（标题 y 593.5，线 617.5）；候选在标题上面（线 622，标题 643.5），标题下面没线。
     - 头像 24 → 32（+33%，`hosted-by-section.tsx:17`）；两行间距 38.5 → 44。
     - 姓名：参考字高 12.5、“Johansson” 宽 79（约 16px）；候选字高 11、宽 72（14px，`hosted-by-section.tsx:19`）。
     - X 图标 #999b9d → #5c6168；右缘离栏边 1.5 → 11.5。
     - 标题目测更粗（候选 `font-semibold`，参考像 medium）。
   - **Impact**: 标题和列表之间少了那条线，头像和名字的比例跟参考不一样。

5. **[Going] 分隔线位置反了，头像组明显偏大** (`compare/s1-left-column-bottom.png`, `src/features/event/components/going-section.tsx:8`)
   - **Evidence**:
     - 参考的线在标题下面（标题 y 727，线 751.5）；候选在标题上面（线 771，标题 792）。
     - 头像 24 → 32（+33%）；头像组总宽 95.5 → 152（+59%），相邻头像步距约 14 → 24。
     - 标题到头像的距离 41.5 → 28。
   - **Impact**: 头像组比参考大、摊得更开，一眼就能看出来。

6. **[Utility links] 上面多一条分隔线，文字偏深** (`compare/s1-left-column-bottom.png`, `src/app/page.tsx:70`)
   - **Evidence**:
     - 候选在 Contact the Host 上面多一条通栏分隔线（y 902，#e1e3e5）；参考没有。
     - 文字色 #97999b → #5c6168（`contact-host-dialog.tsx:50`、`report-event-dialog.tsx:50`）。
     - 参考里 Contact the Host（y 847.5）和 Report Event（y 876）都在视口内；候选的 Contact the Host 在 y 923.5，Report Event 被上面各块的增高挤出了视口。
   - **Impact**: 这两个弱化链接在候选里变成了带分隔线的一节，颜色也不再是最浅的一档。

7. **[Event title] 标题变成一行，字号偏小** (`compare/s1-right-column-title.png`, `src/features/event/components/event-summary.tsx:27`)
   - **Evidence**: 参考两行（“Ruby SG November / Meetup”），候选一行。大写字高 34.5 → 32（约 48px → 44px，`lg:text-[2.75rem]`）；“Ruby SG November” 墨迹宽 416 → 393。右栏加宽 24px 也让它更容易排成一行。
   - **Impact**: 标题块少一行，右栏下面的内容相对位置都变了。

8. **[Registration card] 卡片的药丸、按钮、底部行样式都跟参考不一样** (`compare/s1-right-column-card.png`, `src/features/registration/components/registration-card.tsx:66`)
   - **Evidence**:
     - 卡面色一致（#f8f8fa）。候选是 1px 实线描边 #e5e6e8、没阴影；参考是很淡的边加底部柔和阴影。尺寸约 569×303 → 590×296。
     - 头像 40 → 44。
     - 倒计时药丸：参考灰底 #eff1f3、没边、高 26；候选白底 #ffffff 加描边 #eceded、高 30（`registration-card.tsx:76`）。时间的橙色约 #dd743a → #c85d17（`globals.css:13`）。
     - 标题“You're In”：字高 16 → 15（约 22px → 20px），宽 85 → 79.5。
     - 确认文案：参考整行宽 520（约 16px），邮箱和正文同为灰色（#65676b）只是加粗；候选宽 473（14px），邮箱是近黑 #131517（`registration-card.tsx:30`）。
     - 操作行：按钮高 30 → 36（+20%），图标按钮 30×30 → 36×36；底色 #f0eff2 → #eaeaeb；文字 #55565a → #262626（`button.tsx:13`）。QR 图标、钱包图标（14×11 → 19×15，多了黑描边）、Invite 图标（转发箭头 → 上传箭头，`invite-friend-dialog.tsx:56`）轮廓都不同。
     - 取消行：链接“canceling your registration”参考和正文同灰（#686a6d）加浅下划线；候选是近黑 #131517 加深下划线（`cancel-registration-dialog.tsx:44`）。
     - 底部行：参考整行是弱化灰（标题 #97999b、宽 178、约 16px semibold；摘要 #989a9c；箭头浅灰），上方分隔线左右内缩；候选标题近黑 #131517、14px medium（宽约 157.5），摘要 #5c6168，分隔线通栏（`reminder-dialog.tsx:55`）。
   - **Impact**: 卡片整体比参考对比更强；药丸、按钮和底部行都不是参考里的样子。

9. **[About Event] 分隔线位置反了，小标题放大，链接变黑** (`compare/s1-right-column-about.png`, `src/features/event/components/about-event.tsx:29`)
   - **Evidence**:
     - 参考的线在标题下面（标题 y 691，线 715）；候选在标题上面（线 645，标题 666.5），标题下面没线（`section.tsx:13`）。
     - 小标题“Build and deploy…”：参考和正文同字号（字高 15.5，宽 355），紧贴下一段（间距 24）；候选放大到 18px（字高 18，宽 386，+9%），离下一段 44.5。
     - 链接“The One Person Framework”：参考灰字 #696e73 加浅下划线 #dcdedf；候选和正文同色 #131517 加下划线 #a1a1a1（`about-event.tsx:16`）。
     - 正文行距 24 → 26（`about-event.tsx:38`）；同字号下文字更宽（“We have … meetup:” 448.5 → 469.5），折行不同（参考在“demonstration,”后换行，候选在“exciting”后换行）。
   - **Impact**: 标题区的结构和参考不同，小标题更抢眼，链接不再是灰色。

10. **[Backdrop] 遮罩更暗，还多了模糊** (`compare/overview-screen-2.png`, `src/components/ui/dialog.tsx:22`)
    - **Evidence**: 遮罩下的画布 #ced0d1 → #b6b8b9。封面红在参考里被洗成灰粉 #b58285，候选还是饱和深红 #a30d22：参考像一层浅色半透明罩，候选是 25% 黑（`bg-black/25`）。参考的背景文字清晰，候选整页模糊（`backdrop-blur-[2px]`）。
    - **Impact**: 弹窗后面的页面比参考暗，而且是糊的。

11. **[Modal container] 多了标题栏和关闭按钮，位置低约 110px** (`compare/s2-modal.png`, `src/components/ui/dialog.tsx:41`)
    - **Evidence**:
      - 候选多出标题“Ticket QR Code”（y 278–291.5，`ticket-dialog.tsx:24`）和右上角关闭 X（x 897–907，`dialog.tsx:48`）；参考没有标题也没有可见的关闭按钮。
      - 位置：参考 x 586–926、y 143–573.5（中心 y 358）；候选 x 580–932、y 252.5–693.5（中心 y 473，视口垂直居中）。顶边低 109.5px。水平都居中（中心 x 756）。
      - 尺寸 340×430.5 → 352×441。
      - 表面：参考是略透的灰白（#f6f6f6–#fafafa，左上角透出封面的粉 #f6efef）；候选是不透明纯白 #ffffff。
    - **Impact**: 弹窗多了一行标题和一个 X，而且出现在屏幕正中间，不是参考里偏上的位置。

12. **[QR frame] 虚线框小了约 15%** (`compare/s2-modal.png`, `src/features/ticket/components/ticket-dialog.tsx:27`)
    - **Evidence**: 虚线框 284×274 → 242×242（宽 −15%，高 −12%）。QR 码都是 200×200，所以内边距从横 42、竖 37 变成 21。虚线粗 2px → 1px。框到弹窗左右边 28 → 55。
    - **Impact**: QR 码在框里显得挤，框两边的留白比参考多一倍。

13. **[Ticket details] 活动名居中了，邮箱没截断，标签变灰** (`compare/s2-modal.png`, `src/features/ticket/components/ticket-dialog.tsx:37`)
    - **Evidence**:
      - 活动名：参考左对齐（x 615，宽 230，约 18px）；候选居中（x 655–858，宽 203，16px）。
      - 分隔线：参考是 2px 点状线，贴到弹窗左右两边；候选是 1px 虚线，左右各缩进 20（x 600–912，`ticket-dialog.tsx:40`）。
      - 标签 Name / Email：参考近黑 #0a0a0a、字高 10；候选灰 #5c6168、字高 9.5（12px）。
      - 值：参考字高 13（“Alex Smith” 宽 78，约 16px）；候选 11.5（宽 70.5，14px）。
      - Email 列起点 x 761 → 696：参考两列等宽，候选 Name 列按内容收窄。
      - 参考的邮箱截成“alexsmith.mobbi…”；候选完整显示“alexsmith.mobbin+1@gmail.com”。
    - **Impact**: 票面信息的对齐、字号层级和截断方式都和参考不同。

### Low
1. **[Event cover] 圆角偏大，多一圈描边，光晕不是参考的向下投影** (`compare/s1-left-column-top.png`, `src/features/event/components/event-cover.tsx:25`)
   - **Evidence**: 尺寸一致（330×330）。圆角 12 → 16。候选多一圈 1px 浅灰描边（`border border-subtle`）。光晕：参考是偏下的红色投影（底边外 2px 处 #efc8cc，约 45px 才淡出，顶边外只有 #f2e4e7）；候选四边均匀、更淡（各边外 2px 都是 #f1e1e5，`event-cover.tsx:14`）。
   - **Impact**: 并排看才能发现封面的角更圆，底下少了那片红色投影。

2. **[Featured badge] 药丸和图标形状不同，前缀文字偏深** (`compare/s1-right-column-title.png`, `src/features/event/components/event-summary.tsx:12`)
   - **Evidence**: 药丸：参考是小圆角矩形、高 26；候选全圆角、高 28。图标：圆角方 19×19 → 圆形 17×17。“Featured in” #9d9fa0 → #5c6168。文字墨迹宽 134 → 144.5（约 13px → 14px）。箭头 #969899 → #5c6168。
   - **Impact**: 徽章略大、更圆，前缀和地名的深浅对比变弱。

3. **[Schedule & venue rows] 图块描边和外链箭头偏深，文字略宽** (`compare/s1-right-column-title.png`, `src/features/event/components/event-summary.tsx:35`)
   - **Evidence**: 两个图块都是 40×40，和参考一致。图块描边从约 #e6e6e8 变成 #d4d4d4（`border-neutral-300`）。外链箭头 #a6aaab → #5c6067。主行“Wednesday, November 13”墨迹宽 191 → 201.5。两行间距 58 → 60。
   - **Impact**: 并排看图块的边框和箭头更显眼，结构和层级没变。

COUNTS: H=0 M=13 L=3
