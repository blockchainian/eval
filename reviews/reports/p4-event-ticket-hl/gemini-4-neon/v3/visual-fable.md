## Coverage
- 对比了 `reference/` 和 `rendered/` 的两张全屏图，以及 `compare/` 下全部 10 张对比图。
- 用 Pillow 在 3024×1890 原图上取像素，量了各元素的包围盒、文字行宽、行距、分隔线位置和取样颜色，数值都换算成 CSS px。
- 量过的对象：画布色、内容区左右边界、两栏宽度和间距、导航各项位置和颜色、封面尺寸圆角和光晕、左栏各行、标题字高和行距、日期地点行、报名卡各部件、About 行距、遮罩色、弹窗位置尺寸、二维码和虚线框、票面文字。
- 源码只用来定位样式所在行。

## Findings

### High
None.

### Medium
1. **[Page layout] 内容区变窄，栏间距变大** (`compare/overview-screen-1-event-detail.png`, `src/app/page.tsx:26`)
   - **Evidence**: 内容区参考 x 292–1220、宽 928，候选 x 310–1202、宽 892，左右各缩 18。栏间距参考 32，候选 44。右栏参考宽 566、起点 x=654，候选宽 518、起点 x=684，窄 48 即 8.5%，起点右移 30。左栏都是 330。封面顶部参考 y=68，候选 y=73。画布都是 #f3f5f7，水平中心都在 x=756。右栏变窄连带 About 正文换行位置不同。
   - **Impact**: 整页内容更挤向中间，右栏所有部件右移并变窄，正文多折一行。
2. **[Top navigation] 颜色更深，右侧一组整体左移，头像偏大** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/event-detail/components/top-nav.tsx:48`)
   - **Evidence**: 导航文字和图标参考 #989a9c，候选 #5c6168；Create Event 参考 #585a5c，候选 #131517。品牌标记参考 x 17.5–34.5、宽 17，候选 x 29–43、宽 14，右移 11.5。主导航图标参考宽 16，候选宽 13，Events 图标字形不同；项间距参考 21，候选 29。时钟右缘参考 1290.5，候选 1248.5，左移 42；Create Event 左移 39；搜索左移 27.5；铃铛左移 14；搜索到铃铛的间距参考 17.5，候选 32。头像参考约 24，候选 30，大 25%。文字垂直中心参考 y≈26，候选 y≈28。
   - **Impact**: 导航从浅灰的弱化样式变成深色，右侧各项位置明显不同，头像更抢眼。
3. **[Presented by] logo 偏大，社区名偏小，描述换行不同** (`compare/s1-left-column-top.png`, `src/features/event-detail/components/event-sidebar.tsx:30`)
   - **Evidence**: logo 参考 32，候选 36 外加 1px 描边，大 12.5%。社区名宽参考 127，候选 115.5，小 9%。描述第一行同样文字宽参考 328，候选 313.5；参考第二行止于 “and make”、第三行是 “new friends.”，候选第二行止于 “and make new”、第三行是 “friends.”。订阅按钮图标字形不同。地球图标参考 #989a9c，候选 #5c6168。
   - **Impact**: 头部比例变了，logo 更大而名字更小，描述的折行和参考不一样。
4. **[Going] 头像堆叠更长，重叠更少** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/event-sidebar.tsx:137`)
   - **Evidence**: 六个头像的堆叠宽参考 95.5，候选 126，宽 32%。头像参考 24，候选 26。相邻头像步距参考约 14.3，候选 20。摘要文字宽参考 223.5，候选 213.5。
   - **Impact**: 头像排得更松更长，不像参考那样紧密叠在一起。
5. **[Utility links] 颜色过深，位置下移** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/host-actions.tsx:91`)
   - **Evidence**: 文字颜色参考 #97999b，候选 #5c6168。与上方摘要文字的间距参考 29，候选 38.5。两行行距参考 28.5，候选 26。Contact the Host 宽参考 111.5，候选 104。
   - **Impact**: 参考里这两个链接是最弱的浅灰，候选和正文次级文字一样深，层级被抬高。
6. **[Featured badge] 胶囊表面样式不同** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:23`)
   - **Evidence**: 参考是 #eceef0 平涂、无描边的小圆角矩形；候选是近白 #fdfdfe、带描边和投影的全圆角胶囊。高度参考 27.5，候选 29.5。图标参考 19，候选 16。“Featured in” 颜色参考 #919395，候选 #5d6067。
   - **Impact**: 徽章从低调的灰底标签变成白色描边胶囊，更像一个按钮。
7. **[Event title] 字号小约 10%，行距更紧** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:40`)
   - **Evidence**: 大写字母高参考 34，候选 30.5，小 10%。第一行宽参考 415.5，候选 378，小 9%。两行行距参考 55.5，候选 47。标题块高参考 98.5，候选 87。换行位置一致。
   - **Impact**: 页面最大的标题明显小一号，也更扁。
8. **[Registration card] 表面、按钮和文字层级都有偏差** (`compare/s1-right-column-card.png`, `src/features/event-detail/components/registration-card.tsx:26`)
   - **Evidence**: 表面参考 #f8f8fa、无可见描边；候选 #fbfbfc 加 1px #e9e9ea 描边，底部行另铺 #f5f5f6，分隔线通栏，而参考分隔线内缩在 x 671–1204。头像参考 40，候选 44。倒计时参考是全圆角胶囊，候选是小圆角矩形；强调色参考 #ff7736，候选 #b44c10。确认信息整行宽参考 519.5，候选 469，小 9.7%；参考里邮箱字重更粗，候选没有加重。按钮高参考 30，候选 36，高 20%；按钮文字参考 #55565a，候选 #131517；二维码和钱包图标字形不同且更大。底部行标题宽参考 178，候选 159，小 10.7%；标题参考 #97999b，候选 #5c6168；副文参考 #989a9c，候选 #656a72。
   - **Impact**: 卡片多了描边和分区底色，按钮更高更黑，确认文字更小，底部一行从浅灰提示变成深色文字，倒计时的橙色也偏暗。
9. **[About Event] 小标题和正文被拉开** (`compare/s1-right-column-about.png`, `src/features/event-detail/components/event-about.tsx:17`)
   - **Evidence**: 小标题到下一段首行的行距参考 24.5，候选 37.5，多出 13；参考里小标题紧贴正文。段落间行距参考 44，候选 39。链接颜色参考 #64686c，候选 #3f444b。
   - **Impact**: 小标题不再和它的段落连成一块，正文节奏和参考不同，链接更深。
10. **[Backdrop] 遮罩更暗，页面被模糊** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:20`)
    - **Evidence**: 遮罩下画布色参考 #ced0d1，候选 #b6b8b9。遮罩下封面色参考 #b58285，褪成灰粉；候选 #a30e22，仍是饱和深红。参考里背后的页面文字保持清晰，候选整页被模糊。
    - **Impact**: 参考是一层浅灰的褪色罩，候选是深色加模糊，弹窗背后的观感完全不同。
11. **[Modal container] 弹窗垂直位置低约 114，高度偏矮** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:39`)
    - **Evidence**: 参考弹窗 y 142.5–574.5，中心 y=358.5；候选 y 271–674.5，中心 y=472.75，整体下移约 114。尺寸参考 339.5×432，候选 344×403.5，矮 6.6%。表面参考 #f8f8f8 且透出底色，盖在封面上的部分是 #f6efef；候选是纯白 #ffffff。水平中心一致，两边都没有标题栏和关闭按钮。
    - **Impact**: 参考的弹窗靠上，候选居中，位置一眼可见不同；候选表面也更白更实。
12. **[QR frame] 二维码偏大，上下留白偏小** (`compare/s2-modal.png`, `src/features/event-detail/components/ticket-pass-dialog.tsx:62`)
    - **Evidence**: 二维码参考 200×200，候选 220×220，大 10%。虚线框参考 283.5×275，候选宽 303.5、高约 262。二维码上下留白参考 38，候选 21；左右留白都是 42。框到弹窗边缘参考四周 27.5，候选左右 20、顶部 17.5。
    - **Impact**: 二维码几乎顶满虚线框，参考那种四周留白的票面感变弱。

### Low
1. **[Event cover] 圆角略大，光晕略浓** (`compare/s1-left-column-top.png`, `src/features/event-detail/components/event-cover.tsx:21`)
   - **Evidence**: 尺寸都是 330×330。圆角参考约 12，候选约 16。封面左侧 10px 处参考 #f1dce1，候选 #efcfd5；上方 10px 处参考 #f4eaee，候选 #f0d6dc。
   - **Impact**: 并排看才能发现封面角更圆，四周红晕更重，上方尤其明显。
2. **[Hosted By] 名字略小，头像略大，X 图标更深** (`compare/s1-left-column-bottom.png`, `src/features/event-detail/components/event-sidebar.tsx:98`)
   - **Evidence**: Ted Johansson 宽参考 110，候选 100.5，小 8.6%。头像参考 24，候选 26。头像到名字的间距参考 8.5，候选 10.5。X 图标参考 #999b9d，候选 #5c6168。标题宽参考 67，候选 62.5。分隔线参考 #e5e7e9，候选 #e0e1e3。
   - **Impact**: 结构一致，主持人名字的分量比参考轻一点。
3. **[Schedule & venue rows] 日期数字更粗更黑，方块底色更白** (`compare/s1-right-column-title.png`, `src/features/event-detail/components/event-header.tsx:54`)
   - **Evidence**: 日期数字参考 #5d6165 常规字重，候选 #171517 加粗。日期方块底色参考 #f2f2f4 接近画布，候选近白 #fdf5f6。标题到日期行的间距参考 27.5，候选 23。主文字宽参考 191，候选 187。
   - **Impact**: 日历方块里的 13 更抢眼，两个方块像白色卡片，其余结构一致。
4. **[Ticket details] 标签偏灰，列位置和截断略有不同** (`compare/s2-modal.png`, `src/features/event-detail/components/ticket-pass-dialog.tsx:79`)
   - **Evidence**: Name 和 Email 标签参考 #0a0a0a，候选 #5c6168。活动标题宽参考 230，候选 221；姓名值宽参考 78，候选 73.5。Email 列相对 Name 列的偏移参考 146，候选 160。邮箱参考截到 “alexsmith.mobbi...”，候选截到 “alexsmith.mobbin...”。标题到分隔线参考 15.5，候选 18.5；底部留白参考 21.5，候选 18.5。
   - **Impact**: 标签从黑色变成灰色，文字略小，并排看才明显。

COUNTS: H=0 M=12 L=4
