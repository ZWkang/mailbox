# Radix Color System

## Context

- 用户指出 UI 样式规范应该基于 Radix UI Colors，并说明 `@radix-ui/colors` 依赖已经安装。
- 官方文档要点：
  - 生产环境使用包内 CSS/JS，不使用 CDN。
  - CSS 用法是只导入需要的 scale，再通过 CSS variables 消费。
  - light scale 作用于 `:root`、`.light`、`.light-theme`；dark scale 作用于 `.dark`、`.dark-theme`。
  - 每个 scale 有 12 个 step，并有固定用途。
  - 推荐用 semantic alias、use-case alias 和 dark mode mutable alias 管理主题。
- Follow-up correction:
  - Radix scale 是状态和层级模型，不是把 `primary`/`blue-9` 当普通按钮默认色。
  - 邮箱工作台默认 neutral-first；step 9/10 只用于明确的 solid emphasis。
  - `Button` default variant 只代表主操作按钮形态，业务代码里的普通工具按钮必须显式选择 `outline`、`ghost` 或 `secondary`。
  - 用户明确补充：本次目标是学习 Radix 12-step 的用途表，不是把 blue 定成系统 accent；低层级 UI background、hover、active/selected、border 和 focus ring 应回到 neutral scale。
- 初始状态：`src/styles/global.css` 使用模板默认 `oklch(...)` token，少量组件存在 raw Tailwind color family。
- Follow-up 当前问题：`--accent`、`--sidebar-accent`、`--ring` 和 `--primary` 被映射到 blue，导致普通选中态、侧栏状态和默认按钮出现系统蓝色。
- Follow-up button correction：`--primary: var(--slate-9)` 让默认按钮变成中灰；`hover:bg-primary/80` 又引入透明叠色，导致按钮不像实体黑色命令按钮。
- Follow-up checkbox correction：设置页的 secure checkbox 是原生 `<input type="checkbox">`，没有经过 shadcn/token class；浏览器默认 `accent-color` 仍会显示系统蓝色。

Relevant paths:

- `docs/architecture/ui-color-system.md`
- `src/styles/global.css`
- `src/components/drag-window-region.tsx`
- `src/features/mailbox/ui/mailbox-page.tsx`
- `docs/plan/INDEX.md`

## Scope

- In scope:
  - 将 `docs/architecture/ui-color-system.md` 扩展为 Radix Colors 的项目级执行规范。
  - 在 `src/styles/global.css` 导入需要的 Radix CSS scales，并把 shadcn/Tailwind tokens 映射到 Radix variables。
  - 保留当前 shadcn token 名称，让现有 `bg-background`、`text-muted-foreground` 等类继续可用。
  - 去掉本次发现的明显 raw color class，用语义 token 表达。
  - 更新计划索引并记录验证。
- Out of scope:
  - 不重做邮箱布局。
  - 不批量调整所有组件密度、动效或排版。
  - 不新增颜色选择器、主题系统或运行时 palette 切换。

## Checklist

- [x] Read current plan index and existing color guidance.
- [x] Read Radix Colors official docs for installation, usage, aliasing, and 12-step scale.
- [x] Update project color-system documentation.
- [x] Map global CSS tokens to Radix Colors.
- [x] Replace obvious raw color classes with semantic tokens.
- [x] Verify documentation and style changes.
- [x] Clarify that Radix step 9/10 must not become default blue chrome.
- [x] Move low-level UI tokens back to neutral Radix steps and keep blue limited to explicit info state.
- [x] Restore default buttons to high-contrast neutral command styling without transparent hover overlay.
- [x] Add global native form-control `accent-color` so checkbox/radio/range do not fall back to browser blue.

## Verification

- Commands to run:
  - `rg -n "Radix UI Colors|@radix-ui/colors|12-step|semantic alias|mutable alias|raw Tailwind" docs/architecture/ui-color-system.md AGENTS.md docs/plan/2026-05-02-radix-color-system.md`
  - `rg -n "@radix-ui/colors/(slate|blue|green|amber|red|black-alpha|white-alpha)|--background: var\\(--slate-1\\)|--primary: var\\(--slate-12\\)|--primary-hover: var\\(--slate-11\\)|--accent: var\\(--slate-5\\)|--ring: var\\(--slate-7\\)|--info: var\\(--blue-9\\)|--success: var\\(--green-9\\)|accent-color: var\\(--primary\\)" src/styles/global.css`
  - `rg -n "text-gray|bg-slate|bg-red|bg-emerald|oklch\\(" src/styles/global.css src/components src/features`
  - `rg -n "[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>" docs/architecture/ui-color-system.md docs/plan/2026-05-02-radix-color-system.md src/styles/global.css src/components/drag-window-region.tsx src/features/mailbox/ui/mailbox-page.tsx`
  - `git diff --check`
  - `bun run check`
  - `bun run test`
  - `bun run start`
  - `npx playwright screenshot --browser chromium --viewport-size=1440,900 http://localhost:5173 /tmp/mailbox-radix-colors-1440.png`
  - `node --input-type=module -e 'import { chromium } from "@playwright/test"; const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1440, height: 900 } }); await page.goto("http://localhost:5173", { waitUntil: "networkidle" }); await page.evaluate(() => document.documentElement.classList.add("dark")); await page.waitForTimeout(100); await page.screenshot({ path: "/tmp/mailbox-radix-colors-dark-1440.png", fullPage: true }); await browser.close();'`
- Result:
  - Content search found the Radix dependency, source imports, 12-step model, semantic aliases, mutable aliases, and raw color rules.
  - Global CSS search found Radix scale imports and semantic token mappings.
  - Raw color search found no remaining `text-gray`, `bg-slate`, `bg-red`, `bg-emerald`, or `oklch(...)` matches in `src/styles/global.css`, `src/components`, or `src/features`.
  - Conflict-marker and trailing-whitespace search returned no matches.
  - `git diff --check` passed.
  - `bun run check` passed.
  - `bun run test` passed.
  - `bun run start` launched Electron and exposed the renderer at `http://localhost:5173/`; it was stopped after screenshot verification.
  - Light and forced-dark 1440px screenshots rendered with Radix-backed tokens and no obvious overlap or blank surfaces.
  - Follow-up clarification search found the neutral-first, solid emphasis, and explicit button variant rules.
  - Follow-up `bun run check` passed.
  - Follow-up correction changed `primary`, `accent`, `sidebar-accent`, `ring`, `sidebar-ring`, and `chart-1` from blue to neutral Radix steps; blue remains only as `info`.
  - Button correction changed `primary` / `sidebar-primary` to neutral step 12 and added `primary-hover` / `sidebar-primary-hover` on step 11, then replaced `hover:bg-primary/80` with `hover:bg-primary-hover`.
  - Checkbox correction added global `accent-color: var(--primary)` for native checkbox/radio/range controls and documented why native form controls can otherwise keep system blue.

## Status

- Current status: completed.
