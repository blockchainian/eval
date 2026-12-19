**结论**：功能和数据接线基本符合 SPEC，没有 P0/P1 问题，剩下的是 2 个 P2 和 2 个 P3。

**验证结果**（来自 `_review_artifacts/verify.json`）：
- `typecheck` exit 0，`lint` exit 0，`build` exit 0。
- `test` exit 0，Playwright 13/13 通过，用时 10.0s。
- 运行时 `errors: []`，三个视口的 overflow 字段都为空。
- 只读文件（`SPEC.md`、`mock-api/fixture.ts`、`reference/*`、`public/images/*`）没被改动。

**视觉证据缺口**：`_review_artifacts/screenshots/` 是空目录，`verify.json` 里列的 4 张截图都不在。桌面端我用候选自己留下的 `.scratchpad/main/page.png` 和 `pass.png` 对照参考图，这两张比最后一次 CSS 修改早 21 秒。平板和手机端没有渲染图，只做了静态 CSS 检查。

桌面端整体还原度高：封面 330px、右栏 654–1220px、票面弹窗 340×432 和 200px 二维码都和参考图对得上。

- [P2] 首屏封面图关掉了图片优化 — src/app/page.tsx:26-35
  封面是 LCP 图，加了 `preload` 却同时加了 `unoptimized`。这样 `next.config.ts` 里配的 AVIF/WebP 不生效，直接发 126KB 的原始 PNG，也没有 `sizes`。这跟 SPEC「Media & Core Web Vitals」要求用 `next/image` 并优先加载封面的用意不符。修法：去掉 `unoptimized`，加 `sizes="(width < 768px) 100vw, 330px"`。二维码那张（src/features/registration/registration.tsx:14）只有 2.7KB，可以保留。

- [P2] 钱包按钮没用提供的素材，行为也和二维码按钮重复 — src/features/registration/registration.tsx:10-11
  参考图里是彩色的 Apple Wallet 图标，`public/images/apple-wallet.svg` 已经给了。候选用 lucide 的 `WalletCards` 加琥珀色代替，这个素材全程没被引用。这个按钮又被做成同一个 `Dialog` 的第二个 `DialogTrigger`，标着「View wallet pass」，点开的却是二维码弹窗。修法：按钮里渲染 `apple-wallet.svg`，并且不要再当二维码弹窗的触发器。
  另外，候选自己的桌面截图里，确认文案折成了两行，参考图是一行。之后 CSS 又调过 `.registration p` 的字距，所以是否已修好我没法确认，需要渲染图复核。

- [P3] 按钮类控件绕开了 starter 的 `Button`/`buttonVariants()` — src/app/globals.css:161-176, src/features/registration/registration.tsx:10-11,54, src/features/registration/controls.module.css:1-9
  「Add to Calendar」链接、二维码、钱包、Invite、Subscribe 都是用全局 `.tool`/`.subscribe` 重新写的按钮样式，SPEC 要求链接直接用 `buttonVariants()`。同一个问题还有：`globals.css` 大量用裸元素选择器写布局和交互样式（24-25、28-43、66、81-87、218-221 行），会漏到 `Dialog` 和 starter `Button` 上，比如全局 hover 变暗和手机端 `min-width/min-height: 44px`。修法：按钮类控件改用 `buttonVariants()` 变体，页面样式收进带作用域的 class 或 Tailwind 工具类。

- [P3] 社区相关代码放在了 `registration` 域里 — src/features/registration/community.tsx:1-49, src/features/registration/controls.tsx:15-197
  「Presented by / Hosted By / Going」侧栏和 Subscribe、Contact、Report 都在 `src/features/registration/` 下。`controls.tsx` 一个文件装了订阅、提醒、邀请、联系、举报、取消、恢复 7 个控件，`actions.ts` 也一样混着。这不符合 SPEC 按 `src/features/<domain>/` 组织的要求。修法：把社区和主办方相关的组件与 action 拆到 `src/features/community/`，`registration` 只留报名相关的。

其他方面没发现问题：
- **架构**：`page.tsx` 是 Server Component，并行取三份数据；`'use client'` 只在 `controls.tsx` 和 `mobile-menu.tsx`；没有 barrel 文件，也没有新增禁用依赖。
- **写操作**：6 个都是 Zod 校验的 Server Action，走 `client.ts` 并 `revalidatePath('/')`；订阅和提醒用了 `useOptimistic`/`useTransition`。
- **日历**：`/api/calendar` 代理 mock API 的 `.ics`，页面用普通 `<a download>` 链接。
- **测试**：覆盖 SPEC 列的全部流程，没有 mock，前后都调 `/api/reset` 保证可重复。
