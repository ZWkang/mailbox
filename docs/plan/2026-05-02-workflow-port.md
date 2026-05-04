# Workflow Port From gpt-images

## Context

- 用户要求查看 `/Users/zhou/Desktop/wenkang/ai-project/gpt-images/my-app` 中值得学习的 workflow，并搬到当前 `mailbox` 项目。
- 2026-05-04 继续学习源项目中第 2 到第 6 条可迁移规则，并要求拆分 phase 实现。
- 源项目有根 `AGENTS.md` 和 `docs/plan` 计划文档规则；当前项目是 Bun + Electron Forge + Vite + React。

Relevant paths:

- `/Users/zhou/Desktop/wenkang/ai-project/gpt-images/my-app/AGENTS.md`
- `/Users/zhou/Desktop/wenkang/ai-project/gpt-images/my-app/docs/plan/README.md`
- `AGENTS.md`
- `.agents/skills/vercel-react-best-practices/SKILL.md`
- `skills-lock.json`
- `docs/architecture/project-map.md`
- `docs/architecture/feature-first-module-design.md`
- `docs/architecture/type-first-contracts.md`
- `docs/architecture/ui-color-system.md`
- `docs/plan/README.md`
- `docs/plan/INDEX.md`
- `src/routes/`

## Scope

- In scope:
  - 为当前项目建立 `docs/plan` 长期计划面。
  - 增加 repo-specific 的中文 `AGENTS.md`，保留用户的中文回复和 debug-first 规则。
  - 用 tree 形式展示当前项目结构和 TanStack Router 页面路由。
  - 补充适配当前 Electron/TanStack Router 项目的 feature-first 模块设计。
  - 增加 contract/type-first 设计规则，要求新 feature 和 IPC 边界先定义 schema/type/state。
  - 增加 Radix UI Colors 作为 UI 色彩设计决策规则。
  - 安装 `vercel-react-best-practices` skill，并让 `AGENTS.md` 指向本地 skill。
  - 压缩 `AGENTS.md`，将参考类内容改为按需引用的架构文档。
  - 明确当前项目产品定位是桌面邮箱客户端。
  - 明确邮件协议边界默认使用 IMAP + SMTP。
  - 把源项目中“先计划、持续更新 checklist、记录真实验证、归档碎片”的流程适配到 Bun/Electron 项目。
  - Phase 1: 将架构细则继续沉淀到 `docs/architecture/`，保持 `AGENTS.md` 只做硬约束和入口指针。
  - Phase 2: 将乐观 UI/source-of-truth 边界适配为邮箱场景规则。
  - Phase 3: 强化 `docs/plan` 的 phase 执行、索引和归档规则。
  - Phase 4: 补充运行态、浏览器、截图和 Electron 验证前复用现有服务/进程的规则。
  - Phase 5: 将 UI 结构秩序和反面约束落入规则，避免装饰性漂移。
- Out of scope:
  - 不迁移源项目的 Bun/Hono/Next.js/Drizzle/部署脚本。
  - 不修改当前 `.github/workflows`、业务代码或 package scripts。
  - 不把上游模板 git 历史当成本项目规范。

## Checklist

- [x] Inspect source project workflow files.
- [x] Inspect current project structure, scripts, README, CI, and git status.
- [x] Add current-project `AGENTS.md` workflow rules.
- [x] Convert project structure and route display to tree form.
- [x] Add feature-first module design architecture guidance.
- [x] Add contract/type-first architecture guidance.
- [x] Add Radix UI Colors usage rules to `AGENTS.md`.
- [x] Install `vercel-react-best-practices` with `npx skills add`.
- [x] Reference the local React skill from `AGENTS.md`.
- [x] Compress `AGENTS.md` into hard rules and on-demand references.
- [x] Add email-client product positioning to `AGENTS.md` and project map.
- [x] Add IMAP + SMTP protocol boundary to `AGENTS.md` and project map.
- [x] Add `docs/plan` README, template, index, and this plan.
- [x] Phase 1: Add architecture-doc-first rule to `AGENTS.md`.
- [x] Phase 2: Add mailbox optimistic UI and source-of-truth rules to architecture docs.
- [x] Phase 3: Add phase checklist workflow to `docs/plan/README.md`.
- [x] Phase 4: Add service/process reuse rule for runtime verification.
- [x] Phase 5: Add mailbox visual discipline constraints to `AGENTS.md` and UI architecture docs.
- [x] Verify the result.

## Verification

- Commands to run:
  - `rg -n "计划文档|Debug-First|bun run check|docs/plan|Electron Forge|gpt-images|workflow-port" AGENTS.md docs/plan`
  - `rg -n "src/routes|routeTree.gen|/second|tree form" AGENTS.md docs/plan/2026-05-02-workflow-port.md`
  - `rg -n "Feature-First|feature-first|src/features|components/shared|export \\*" AGENTS.md docs/architecture docs/plan`
  - `rg -n "type-first|contract/type-first|Type-First|zod|discriminated union|状态机" AGENTS.md docs/architecture docs/plan`
  - `rg -n "Radix UI Colors|Radix scale usage|alpha scale|--accent-solid|--text-strong" AGENTS.md docs/plan`
  - `rg -n "vercel-react-best-practices|React/渲染层|computedHash" AGENTS.md skills-lock.json .agents/skills/vercel-react-best-practices/SKILL.md docs/plan`
  - `rg -n "按需加载参考|project-map|ui-color-system|feature-first-module-design" AGENTS.md docs/architecture docs/plan`
  - `rg -n "邮箱客户端|desktop email client|mailbox navigation|compose|account/sync" AGENTS.md docs/architecture/project-map.md docs/plan`
  - `rg -n "IMAP|SMTP|Exchange/EWS|Gmail API|Graph API" AGENTS.md docs/architecture/project-map.md docs/plan`
  - `rg -n "架构规则优先|Source Of Truth|optimistic|乐观 UI|Phase Work|复用|Visual Discipline|结构秩序" AGENTS.md docs/architecture docs/plan`
  - `rg -n "[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>" AGENTS.md docs/architecture docs/plan`
  - `git diff --check`
- Result:
  - Content search found the migrated workflow rules in `AGENTS.md` and `docs/plan`.
  - Route tree search found the `src/routes` and `/second` route display in `AGENTS.md`.
  - Feature-first search found the module boundary rules in `AGENTS.md` and `docs/architecture/feature-first-module-design.md`.
  - Type-first search found the contract/schema/state-machine rules in `AGENTS.md` and `docs/architecture/type-first-contracts.md`.
  - Radix UI Colors search found the color-decision rules in `AGENTS.md`.
  - React skill search found `vercel-react-best-practices` in `AGENTS.md`, `skills-lock.json`, and the installed skill file.
  - On-demand reference search found the compressed `AGENTS.md` references and the split architecture docs.
  - Email-client positioning search found the product direction in `AGENTS.md` and `docs/architecture/project-map.md`.
  - IMAP + SMTP search found the protocol boundary in `AGENTS.md` and `docs/architecture/project-map.md`.
  - 2026-05-04 phase search found the architecture-doc-first, source-of-truth, optimistic UI, phase workflow, verification reuse, and visual discipline rules.
  - Conflict-marker and trailing-whitespace search returned no matches.
  - `git diff --check` passed.

## Status

- Current status: completed, including the 2026-05-04 phase expansion.
- Notes: This is documentation/workflow-only work. The local `tree` binary is not installed, so the tree block was written from inspected repository paths.

## 2026-05-04 Component Refactor

### Context

- 用户要求重构当前组件，增加“监工 agent”视角，避免 React 组件过大，并尽量采用复合组件模式。
- 当前 `src/features/mailbox/ui/mailbox-page.tsx` 和 `src/features/settings/ui/settings-page.tsx` 都超过 1000 行，页面根组件、布局、列表、表单和局部 UI 组件混在同一文件里。

### Scope

- In scope:
  - 将 mailbox 页面拆成页面编排、布局壳、侧栏、邮件列表、阅读/撰写面板、feature-local helpers/types。
  - 将 settings 页面拆成页面编排、设置布局、账号设置工作区、账号表单、账号列表、field/helper/type 模块。
  - 页面根组件继续作为 composition root，不迁移 IPC/action 边界。
  - 使用 feature-local 复合组件，不提升到 `components/shared`。
- Out of scope:
  - 不改变 IMAP/SMTP、SQLite、搜索、同步、发信等业务行为。
  - 不引入新的状态库、mock 成功路径或静默 fallback。
  - 不手改 `src/routeTree.gen.ts`。

### Checklist

- [x] Inspect oversized React components and existing dirty worktree.
- [x] Split mailbox feature UI into compound component files.
- [x] Split settings feature UI into compound component files.
- [x] Run focused verification for lint/type/test surface.

### Verification

- Commands to run:
  - `bun run check`
  - `bun run test src/tests/unit/mailbox-page.test.tsx src/tests/unit/settings-page.test.tsx`
  - `git diff --check`
  - `rg -n "[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>" docs/plan src/features/mailbox src/features/settings`
- Result:
  - `bun run check`: passed.
  - `bun run test src/tests/unit/mailbox-page.test.tsx src/tests/unit/settings-page.test.tsx`: passed, 2 files / 17 tests.
  - `git diff --check`: passed.
  - Conflict-marker and trailing-whitespace search returned no matches.

### Status

- Current status: completed.
