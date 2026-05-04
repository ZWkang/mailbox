# Settings Entry

## Context

- 用户要求在邮箱首页左侧底栏增加设置入口，可以前往设置页面。
- 当前 Electron host settings 的 schema、IPC、action 已存在，但本次只实现入口和空设置页，不接读写表单。
- Follow-up bugfix:
  - 设置页侧栏里的条目应该是可点击的页面入口，而不是静态展示块。
  - 邮箱账号添加流程需要重新设计，按账号身份、IMAP 收信、SMTP 发信组织，而不是直接暴露一整张平铺表单。
  - 设置页 `返回应用` 不应继续和 macOS 红绿灯放在同一行；右侧顶部也需要真实可拖拽窗口区域。
  - 设置页视觉需要参考 Codex App 设置页：左侧轻量 settings rail，右侧居中窄内容列，常规页作为默认入口。
  - 设置页左侧栏顶部留白应更贴近 Codex App，不要显得过度下沉。
  - 邮箱账号页需要改成沉浸式单屏工作台：去掉重复阶段卡片，账号列表做内容区二级导航，IMAP/SMTP 在同一编辑表面内对照填写。
  - JSON 配置只保留为高级入口；账号列表不能显示没有真实健康状态支撑的绿色连接标识。
- Relevant paths:
  - `src/features/mailbox/ui/mailbox-page.tsx`
  - `src/features/settings/ui/settings-page.tsx`
  - `src/routes/settings.tsx`
  - `src/localization/i18n.ts`
  - `src/tests/unit/`
  - `src/tests/unit/setup.ts`

## Scope

- In scope:
  - 在邮箱左侧底栏新增设置入口。
  - 新增 `/settings` 路由和空设置页基础左右分栏。
  - 在设置页左侧栏顶部提供返回应用入口。
  - 补充中英 i18n 文案和 focused unit tests。
  - 将设置页侧栏改为可点击的本地页面导航。
  - 重构邮箱账号添加区域为单屏账号配置工作台，并保留真实 IMAP + SMTP 保存/测试/删除动作。
  - 将 macOS 设置页标题栏拖拽区和返回入口按上下结构拆开。
  - 为 Radix/shadcn 表单控件补充 unit-test-only `ResizeObserver` 测试环境支持。
  - 将设置页改成 Codex App 风格的侧栏和居中内容布局。
  - 收紧设置页左侧栏顶部避让和返回入口下方间距。
  - 将邮箱账号页改成单屏工作台，收敛 JSON 高级入口、底部粘性操作条和 schema-backed 表单提交。
- Out of scope:
  - 不接 host settings 读写。
  - 不新增通知、代理、电源等设置表单。
  - 不改 IPC/schema 或原生 macOS Settings 菜单行为。
  - 不手改 `src/routeTree.gen.ts`。

## Checklist

- [x] Inspect current mailbox sidebar and routing shape
- [x] Add settings route and feature page shell
- [x] Add mailbox sidebar footer entry
- [x] Add Chinese/English i18n keys
- [x] Add focused unit tests
- [x] Run verification
- [x] Make settings sidebar entries clickable page switches
- [x] Redesign mail account configuration flow
- [x] Re-run focused settings verification
- [x] Fix settings titlebar drag affordance
- [x] Align settings shell with Codex App style
- [x] Tighten settings sidebar top spacing
- [x] Redesign mail account settings as a single-screen workspace

## Verification

- Commands to run:
  - `bun run check`
  - `bun run test -- mailbox-page settings-page`
  - `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' docs/plan src`
- Result:
  - `bun run check` passed.
  - `bun run test -- mailbox-page settings-page` passed: 2 files, 8 tests.
  - `rg` scan found no conflict markers or trailing whitespace in `docs/plan` and `src`.
  - Follow-up `bun run check` passed.
  - Follow-up `bun run test -- settings-page` passed: 1 file, 5 tests.
  - Follow-up conflict-marker and trailing-whitespace scan returned no matches.
  - `bun run package` passed.
  - Earlier account configuration screenshot verification passed for the previous account-flow screenshot and `output/playwright/settings-sidebar-overview.png`.
  - Electron DOM check confirmed the selected sidebar button changes when switching between Settings and Mail Accounts.
  - Titlebar drag follow-up:
    - `bun run test -- settings-page` passed: 1 file, 8 tests.
    - `bun run check` passed.
    - `git diff --check -- src/features/settings/ui/settings-page.tsx src/tests/unit/settings-page.test.tsx src/tests/unit/setup.ts docs/plan/2026-05-03-settings-entry.md` passed.
    - `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' docs/plan/2026-05-03-settings-entry.md src/features/settings/ui/settings-page.tsx src/tests/unit/settings-page.test.tsx src/tests/unit/setup.ts` returned no matches.
    - `bun run package` passed.
    - Electron Playwright DOM check confirmed the top titlebar strip is `display: block` with `-webkit-app-region: drag`, the return link is not inside a drag layer, and the right-side settings title header is draggable.
    - Screenshot: `output/playwright/settings-titlebar-drag.png`.
  - Codex-style settings follow-up:
    - `bun run check` passed.
    - `bun run test -- settings-page` passed: 1 file, 8 tests.
    - `bun run package` passed.
    - Electron Playwright DOM check confirmed the sidebar width is 280px, the centered content shell is 880px wide, the top drag strip is still draggable, and the return link is not inside a drag layer.
    - Screenshot: `output/playwright/settings-codex-style.png`.
  - Sidebar top-spacing follow-up:
    - `bun run test -- settings-page` passed: 1 file, 8 tests.
    - `bun run check` passed.
    - `git diff --check -- src/features/settings/ui/settings-page.tsx docs/plan/2026-05-03-settings-entry.md` passed.
    - `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' docs/plan/2026-05-03-settings-entry.md src/features/settings/ui/settings-page.tsx` returned no matches.
    - `bun run package` passed.
    - Electron Playwright DOM check confirmed the return link now starts at `y=56`, the sidebar remains 280px wide, and the right-side top drag strip remains `-webkit-app-region: drag`.
    - Screenshot: `output/playwright/settings-sidebar-tight-top.png`.
  - Single-screen account workspace follow-up:
    - `bun run check` passed.
    - `bun run test -- settings-page` passed: 1 file, 12 tests.
    - `bun run package` passed.
    - Account list no longer renders a persistent success/connected state; connection success only appears as explicit test feedback.
    - Form and advanced JSON submissions both parse through the canonical mail account input schema before calling the mail action.
    - Electron screenshot verification captured `output/playwright/settings-account-workspace.png`; DOM check confirmed the action bar is sticky and visible, the settings drag region remains `-webkit-app-region: drag`, JSON remains an advanced entry, and no persistent connected/success status is rendered in the account list.

## Status

- Current status: completed.
