# 项目 Agent 规范

## 语言与回复

- 默认用中文回复，除非用户明确要求其他语言。
- 最终答复不要在末尾追加泛泛的后续任务或增强建议。

## 按需加载参考

先判断任务类型，再读取对应文档；不要一开始加载所有参考。

- 项目结构、路由树、生成文件边界：`docs/architecture/project-map.md`
- feature-first 模块边界：`docs/architecture/feature-first-module-design.md`
- type-first 契约设计：`docs/architecture/type-first-contracts.md`
- 状态变更、乐观 UI 与 source-of-truth 边界：`docs/architecture/feature-first-module-design.md` 和 `docs/architecture/type-first-contracts.md`
- UI 色彩与 Radix UI Colors 规则：`docs/architecture/ui-color-system.md`
- UI 打磨、动效、圆角、阴影、排版、hover/press 微交互：`.agents/skills/make-interfaces-feel-better/SKILL.md`
- 计划文档工作流：`docs/plan/README.md`，入口索引是 `docs/plan/INDEX.md`
- React/渲染层性能规则：`.agents/skills/vercel-react-best-practices/SKILL.md`

## 项目硬约束

- 这个项目的产品方向是桌面邮箱客户端；当前阶段先做收信客户端，后续功能、命名、信息架构和 UI 密度都应优先围绕邮件阅读、收件箱管理、搜索、账户/同步等收信工作流判断。撰写/发信先作为后续设计空间，不要让发信配置阻塞收信账号录入。
- 邮件协议当前按收信优先设计：IMAP 负责收信、文件夹/标签、同步和邮件读取；Hotmail/Outlook.com 等服务商可为 IMAP 引入 OAuth2/XOAUTH2 认证。SMTP/发信流程等用户重新设计后再纳入当前能力。不要在没有用户明确要求时引入 Exchange/EWS、Gmail API、Graph API 或自定义后端邮件协议假设。
- 这是 Electron Forge + Vite + React 项目，包管理器以 Bun 为准；不要切换到 npm、pnpm 或 yarn。
- 不要手改生成或缓存目录：`.vite/`、`out/`、`dist/`、`.tanstack/`、`node_modules/`、`coverage/`、`playwright-report/`。
- `src/routeTree.gen.ts` 是 TanStack Router 生成文件，不要手改。
- shadcn 组件入口是 `src/components/ui/` 和 `components.json`；同步现有 UI 组件用 `bun run bump-ui`。

## 模块组织

- 非平凡页面和产品能力默认按 feature-first 组织；改动前读 `docs/architecture/feature-first-module-design.md`。
- 新 feature、IPC 能力和跨边界数据流默认 contract/type-first；实现前先定义 schema、domain type、状态机和错误形态，细则见 `docs/architecture/type-first-contracts.md`。
- 架构规则优先沉淀到 `docs/architecture/`，`AGENTS.md` 只保留硬约束和入口指针；不要把长篇设计说明堆回根规则。
- `src/routes/*` 只做 URL、loader 前置条件和挂载 feature 页面，不承载大型 UI 树、IPC 编排或状态机。
- `src/features/<feature>` 拥有该能力的 UI、状态、请求编排、局部工具和测试。
- feature 之间不直接互相 import；需要共享时，下沉到 `components/shared`、`utils`、`types` 或明确的 shared action。
- `components/ui` 只接受 props 和事件，不调用 IPC、router 或 feature 状态。
- React 文件持续变大时要主动拆分：优先把业务能力收敛到 `src/features/<feature>`，再在 feature 的 `ui/` 内按复合组件拆出 Header、List、Row、Panel、Toolbar、Dialog 等有语义的子组件，避免单文件同时承载页面结构、状态编排、事件处理和大量 JSX。
- 乐观 UI 只能用于有稳定 id、可快照、可回滚、失败可见的窄操作，例如已读/未读、星标、归档这类本地投影；账号登录、IMAP 同步、正文/附件落库和跨进程持久化必须以后端/主进程真实结果为准。SMTP/发信在重新设计前不作为当前收信客户端的默认工作流。

## 开发命令

- `bun install`: 按 lockfile 安装依赖。
- `bun run start`: 启动 Electron Forge 开发环境。
- `bun run check`: 运行 Ultracite/Biome 检查。
- `bun run fix`: 运行 Ultracite/Biome 自动修复。
- `bun run test`: 运行 Vitest 单测的一次性检查。
- `bun run test:e2e`: 运行 Playwright E2E。
- `bun run test:all`: 串行运行单测和 E2E。
- `bun run package` / `bun run make`: 打包或生成平台安装产物。
- `bun run publish`: 只有用户明确要求发布时才运行。

## 代码与 UI

- TypeScript 使用严格模式，保持路径别名 `@/* -> src/*`。
- 遵循 Ultracite/Biome；不要绕过 `bun run check` 暴露的问题。
- React 组件用函数组件，组件定义保持在顶层，不在组件内部临时定义子组件。
- 写、review 或重构 React/渲染层代码时，先使用 `.agents/skills/vercel-react-best-practices/SKILL.md`。
- 写、review 或重构 UI 视觉细节、动效、hover/press 状态、阴影、边框、排版和微交互时，先使用 `.agents/skills/make-interfaces-feel-better/SKILL.md`；React 性能规则仍使用 `.agents/skills/vercel-react-best-practices/SKILL.md`。
- 做沉浸式、无系统标题栏或自定义标题栏/侧栏贴边页面时，必须先检查 macOS 红黄绿窗口控制区和当前 `trafficLightPosition`。顶部工具栏、角落操作、标题、搜索框等不能遮挡窗口按钮；优先复用 `BaseLayout` 的 `data-platform`、`.draglayer`、`.no-drag` 和类似 `group-data-[platform=darwin]/app-shell:pl-[76px]` 的平台避让样式。视觉验收要看真实页面或截图里的窗口控制区，而不只看组件局部。
- 避免 barrel 文件和宽泛 re-export；优先直接导入真实模块。
- UI 图标优先使用 `lucide-react` 或项目已有图标库。
- 页面配色必须通过 Radix UI Colors 和 `src/styles/global.css` 的语义 token 落地；具体导入、12-step 映射、alias 和 raw color 禁止项见 `docs/architecture/ui-color-system.md`。
- UI 视觉默认服务邮箱工作流：中高信息密度、清晰分栏、稳定对齐和低装饰。不要泛用大圆角、重阴影、渐变背景、过量 badge/pill 或“AI 感”装饰；普通工具栏、侧栏和列表项优先用边框、填充、hover/selected 状态表达层级。
- IPC 能力需要保持 schema、handler、action 的边界清晰；不要把主进程副作用塞进 React 组件。

## Debug-First

- 不要为了“能跑”新增静默 fallback、mock 成功路径、隐藏降级、吞错逻辑或任意 max-turns/max-retry 之类的新边界。
- 失败应显式暴露为错误、日志或失败测试，方便从根因修复。
- 如果出于安全、隐私或用户明确要求必须加边界或 fallback，必须写清楚、可定位、可关闭，不能静默。
- 不要从字段名或模板默认值推断业务语义；先查真实调用链、schema、路由和日志。

## 计划文档

- 非平凡实现、排查或架构调整开始前，先读 `docs/plan/INDEX.md`，再创建或更新 `docs/plan/` 下的计划。
- 新计划命名为 `YYYY-MM-DD-<short-slug>.md`，日期使用当前环境日期。
- 计划至少包含 Context、Scope、Checklist、Verification、Status，并随着工作推进更新。
- 任务属于已有产品区或规则迁移时，优先更新当前计划；拆分 phase 时在同一计划内维护 phase checklist，不要为每个 phase 新建碎片。
- `archive/<YYYY-MM-DD>/` 只作为过程证据，不是新任务的默认 source of truth；当前方向先看 `INDEX.md` 和顶层当前计划。
- 顶层 dated plan 超过 8 个，或一次工作触及 3 个以上 plan 文件时，合并当前事实并归档过期碎片。
- 极小 Q&A、单命令检查、纯格式修正，或用户明确说不要计划时，可以跳过计划文件。

## 验证规则

- 文档/规范类改动至少用 `rg` 做内容级验证，并检查冲突标记与行尾空白。
- React、路由或渲染层改动通常运行 `bun run check` 和相关 Vitest。
- IPC、主进程、preload 或打包边界改动通常补跑 `bun run test`；涉及 Electron 启动或窗口行为时再运行 `bun run test:e2e` 或 `bun run make`。
- HTTP、浏览器、截图、Electron 运行态或 dev server 验证前，先检查是否已有匹配 host、port、环境和页面状态的服务/进程；匹配则复用并在结果里说明，只有不匹配或不可用时才启动新的。
- 视觉或交互改动要尽量用真实页面/截图确认，不只看代码。
- 不要为了通过验证改弱测试或隐藏错误；验证失败时直接报告失败命令和关键错误。

## Git 与 PR

当前历史主要来自上游模板，不能把模板提交记录当成本项目约定。提交信息用短祈使句并带可选 scope，例如 `docs: add planning workflow` 或 `fix(ipc): surface shell errors`。
