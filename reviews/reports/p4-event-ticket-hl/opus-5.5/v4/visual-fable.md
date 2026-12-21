## Coverage
- 对比了 `compare/` 下全部 10 张图：两张 overview、`s1-header-left`、`s1-header-right`、`s1-left-column-top`、`s1-left-column-bottom`、`s1-right-column-title`、`s1-right-column-card`、`s1-right-column-about`、`s2-modal`。
- 用 Pillow 直接在 `reference/` 和 `rendered/` 的 3024×1890 原图上测量，脚本在 `.scratch/`，数值都换算成 CSS px。
- 测量项：画布色；导航每个图标和文字的 x/y 范围与颜色；封面的位置、尺寸、圆角和光晕采样；左栏每一行的 y 位置、x 范围、文字和分隔线颜色；头像堆叠的宽度和步距；徽章、标题、日程和地点行的包围盒与颜色；报名卡片的边缘、圆角、倒计时胶囊、按钮宽度、图标尺寸、页脚行；About 的行位置、行宽、下划线；弹窗的遮罩色、弹窗包围盒、圆角、阴影、虚线框、二维码尺寸、分隔线和姓名邮箱行。
- 没有差异的组件：Page layout，画布都是 #f3f5f7，左栏 x 292–622，右栏 x 654–1220，各行 y 偏差不超过 2px；Event cover，都是 330×330、位于 292,68、圆角约 11px，光晕采样相差不到 6 个色阶；Event title，首行宽 415.5 对 417，行高和断行一致。

## Findings

### High
None.

### Medium
1. **[Top navigation] 导航项水平位置整体偏移，颜色层级不同** (`compare/s1-header-left.png`, `compare/s1-header-right.png`, `src/features/navigation/site-header.tsx:31`)
   - **Evidence**: 参考图里 Events 图标起点 x=292，跟内容列左边对齐；候选在 x=308.5，右移 16.5px。Events 文字 317→332，Calendars 图标 381→391，Discover 图标 491.5→494.5，项间距从 21px 缩到 17px。品牌图标 x 17–34.5 变成 25.5–42.5，右移 8.5px，形状也从细长四角星变成粗十字星。右侧整组左移：时钟 1178.5→1152，左移 26.5px；Create Event 1307.5→1286.5，左移 21px；搜索 1408.5→1391，左移 17.5px；铃铛 1441→1431，左移 10px；头像 1472–1494→1466–1488，左移 6px。图标偏小：Events 图标 16×14 对 14×10，日历 15×15 对 13×13.5。颜色：导航文字 #9b9a9d 对 #6b7078，时钟 #989a9c 对约 #5c6168，候选明显更深；搜索图标反过来，#5a5c5e 对 #878c94，候选更浅。
   - **Impact**: 左侧导航不再跟封面左边对齐，右侧一组更松散并整体往里缩，导航文字比参考更抢眼。

2. **[Going] 头像堆叠比参考宽 19%** (`compare/s1-left-column-bottom.png`, `src/features/event/event-people.tsx:54`)
   - **Evidence**: 六个头像的堆叠在参考图里占 x 292–388，宽 96px，步距约 14.3px；候选占 x 292–406，宽 114px，步距 18px。头像直径都是 24px，差别来自重叠量：参考约 10px，候选 6px。标题、分隔线和摘要文字的位置跟参考一致。
   - **Impact**: 头像排得更开，堆叠右端多出 18px，没有参考那种紧密叠放的感觉。

3. **[Utility links] 链接颜色比参考深很多** (`compare/s1-left-column-bottom.png`, `src/features/event/event-people.tsx:13`)
   - **Evidence**: Contact the Host 和 Report Event 的文字颜色，参考是 #97999b，候选是 #5c6168，跟正文次级文字同色。位置一致，y 847.5 和 876，x 293。
   - **Impact**: 参考里这两个链接是弱化的浅灰，候选里跟上面的摘要文字一样重，层级被抬高，一眼能看出来。

4. **[Registration card] 倒计时强调色、页脚行层级和图标都跟参考不同** (`compare/s1-right-column-card.png`, `src/features/registration/registration-card.tsx:44`, `src/app/globals.css:21`)
   - **Evidence**: 倒计时数值的强调色，参考是亮橙色，最饱和像素 #ff7736；候选是深棕橙 #a84c0c。页脚行 Get Ready for the Event：参考是浅灰 #97999b 的半粗体，标题宽 183px，起点 x=671.5；候选是 #6b7078 的常规字重，宽 179px，起点 x=675.5，右移 4px；副标题 #989a9c 对 #6b7078；右侧箭头 x 1192.5→1188，左移 4.5px。卡片内容左边 673.5→675.5，右移 2px；头像 42×42 位于 672,380 对 40×40 位于 675,382。操作行：二维码和钱包按钮宽 30.5px 对 27px；Add to Calendar 149px 对 145px；Invite a Friend 135px 对 131px。图标造型不同：二维码图标、钱包图标（参考是无描边的米色彩条卡片 14×8，候选是深色描边 15×12）、邀请图标（参考 13×11.5 的分享箭头，候选 12×8.5 的转发箭头）。标题撇号参考是弯撇号，候选是直撇号。取消报名那行文字宽 460px 对 447.5px，下划线 y 562.5 对 564，颜色 #e7e6e9 对 #d8d8da。卡片圆角约 9–10px 对 12px。胶囊 132×25.5 对 129×26。
   - **Impact**: 倒计时从醒目的橙色变成暗棕色，页脚行不再是弱化的浅灰粗体，三个图标按钮的图形也认得出不一样。

### Low
1. **[Presented by] 订阅按钮略大，辅助图标偏深** (`compare/s1-left-column-top.png`, `src/features/community/subscribe-toggle.tsx:43`, `src/app/globals.css:11`)
   - **Evidence**: 订阅按钮圆形底 30×30 对 32×32，图标 13×14 对 15×13.5，造型不同。名称后的箭头颜色 #9f9c9d 对 #6b7078。地球图标 #989a9c 对 #6b7078，y 547 对 545.5。Presented by 小标签宽 74px 对 76.5px。描述首行宽 328px 对 322.5px，断行一致。
   - **Impact**: 并排看能发现订阅按钮大一圈，箭头和地球图标比参考深。

2. **[Hosted By] 姓名右移 2px，X 图标偏深** (`compare/s1-left-column-bottom.png`, `src/features/event/event-people.tsx:40`)
   - **Evidence**: 主持人姓名起点 x 324.5→326.5，头像到姓名的间距 8px 变 10px。X 图标 x 607.5–620.5→605.5–618.5，左移 2px，颜色 #999b9d 对 #6b7078。两行主持人 y 分别是 633.5 对 633、672.5 对 671。分隔线 y 617.5 对 616，颜色 #e5e7e9 对 #e1e3e5。
   - **Impact**: X 图标比参考醒目，其余只有并排才看得出。

3. **[Featured badge] 前缀文字和箭头偏深，胶囊略宽** (`compare/s1-right-column-title.png`, `src/features/event/event-header.tsx:17`)
   - **Evidence**: Featured in 颜色 #919395 对 #5c6168；箭头 #969899 对 #5c6168。地区名右端 x 819→814.5，箭头位置不变，所以文字到箭头的间距 10px 变 15px。胶囊宽约 192px 对 195px。文字基线下移 1px。
   - **Impact**: 前缀文字不再是弱化的浅灰，跟地区名的对比变小。

4. **[Schedule & venue rows] 日期块数字偏黑、边框偏深，图钉偏小** (`compare/s1-right-column-title.png`, `src/features/event/event-header.tsx:41`, `src/features/event/event-header.tsx:65`)
   - **Evidence**: 日期块里的 13，参考是灰色 #66686c，候选是近黑 #131517。两个图块的边框 #e6e1e3 对 #d3d0d2，候选更深；月份条底色 #e4e4e6 对 #eeedf1，候选更浅。图钉图标 17×20 对 14×17。外链箭头 8×8、#a6aaab 对 7×7、#6b7078。文字起点 x 710→708，左移 2px；第二行时间文字宽 218px 对 212.5px。
   - **Impact**: 图块轮廓更硬，日期数字更重，图钉小一号，都要并排才明显。

5. **[About Event] 小标题字重略轻** (`compare/s1-right-column-about.png`, `src/features/event/event-about.tsx:19`)
   - **Evidence**: 粗体小标题那行宽 355px 对 347px，候选笔画更细。链接下划线 y 865.5 对 867，颜色 #e0e2e4 对 #d3d5d7。分隔线 #e5e7e9 对 #e1e3e5。标题、正文行位置和断行一致。
   - **Impact**: 小标题比参考稍弱，链接下划线略深。

6. **[Backdrop] 遮罩下的页面内容透出得更多** (`compare/overview-screen-2-ticket-modal.png`, `src/components/ui/dialog.tsx:20`)
   - **Evidence**: 遮罩后的画布两边都是 #ced0d1。封面红色透过遮罩后，参考是 #b58285，候选是 #a8767e，R 和 G 各低约 13 个色阶；正文文字透过后 #686a6c 对 #6e6f70。两边都没有明显模糊。
   - **Impact**: 封面在遮罩下偏暗偏紫，没有参考那么发白。

7. **[Modal container] 阴影比参考浅，高 2px** (`compare/s2-modal.png`, `src/features/registration/ticket-dialog.tsx:30`)
   - **Evidence**: 弹窗都在 x 586–926，顶边 y=142，宽 340px；高度 432px 对 434px。底边外 1px 处的阴影，参考是 #949494，候选是 #abacad；侧边缘 #adadad 对 #b7b8b8。参考底部最后 6px 有 #f8f8f8 到 #efefef 的渐暗，候选是平的 #fbfbfb。圆角测下来一致。
   - **Impact**: 弹窗的投影和边缘比参考弱，浮起感稍差。

8. **[QR frame] 虚线边框更细** (`compare/s2-modal.png`, `src/features/registration/ticket-dialog.tsx:32`)
   - **Evidence**: 参考边框粗 2px，线段 4px、间隔 2px，颜色 #e7e7e7；候选粗约 1px，线段 3px、间隔 2px，颜色 #e3e4e5。框的位置和尺寸一致：x 614–898，y 170–446 对 170–445。二维码 200×200 对 198×197，差值低于 2px。
   - **Impact**: 虚线框比参考细而密，并排看得出。

9. **[Ticket details] 分隔线样式不同** (`compare/s2-modal.png`, `src/features/registration/ticket-dialog.tsx:49`)
   - **Evidence**: 参考的分隔线是粗约 2px 的点线，周期 4px，颜色 #e3e3e3，位于 y 500–503；候选是粗约 1px 的短划线，线段 3px、间隔 2px，颜色 #e4e4e4，位于 y 501–502。Name 和 Email 标签 y 519.5→521，值 y 540→542，下移 1.5–2px。标题、列位置和邮箱截断一致。
   - **Impact**: 分隔线从圆点变成细短划，看起来更淡。

COUNTS: H=0 M=4 L=9
