## Verification
- `npm run typecheck`：通过，exit 0。
- `npm run lint`：通过，exit 0，无警告。
- `npm run build`：因盲评目录 `node_modules` 符号链接报错，非候选代码问题，未计入 Findings。
- `_review_artifacts/runtime.json`：`ok: true`，无控制台/页面错误与失败请求，`modalOpened: true`，三视口无横向溢出。

## Findings

### High
None.

### Medium
1. **所有位图都加了 `unoptimized`，next/image 的优化被整体关掉** (`src/app/page.tsx:33`)
   - **Evidence**: 8 处 `<Image unoptimized …>`，头像 256×256 PNG 原样下发，使 `images.formats: ['image/avif','image/webp']` 完全不生效。
   - **Impact**: 违背 `SPEC.md` 的 Media & Core Web Vitals 要求。

### Low
1. **移动端为凑 44px 点击区，把行内控件撑高，正文行距被打乱** (`src/features/event/details.tsx:56`)
   - **Evidence**: About 段落链接、`registration-controls.tsx:49`、`community.tsx:8,28` 在移动端撑高行内控件打乱排版节奏。
   - **Impact**: 移动端排版间距小偏差。

2. **两处图标与参考图有细小出入** (`src/features/event/details.tsx:12`)
   - **Evidence**: 新加坡徽章直角缺圆角，主持人 X 链接使用文字字符 `𝕏`。
   - **Impact**: 图标细节与参考图不一致。

3. **订阅开关同时切换 `aria-label` 和 `aria-pressed`，语义互相矛盾** (`src/features/event/subscription.tsx:24`)
   - **Evidence**: `aria-label={active ? 'Unsubscribe' : 'Subscribe'}` 与 `aria-pressed={active}` 并用。
   - **Impact**: 读屏状态表达有歧义。

4. **订阅操作没有捕获 Server Action 抛出的异常** (`src/features/event/subscription.tsx:13`)
   - **Evidence**: `toggleSubscription` 未包裹 `try/catch` 且无 `error.tsx`。
   - **Impact**: 网络/服务端抛错时冒泡到默认错误页。

COUNTS: H=0 M=1 L=4
