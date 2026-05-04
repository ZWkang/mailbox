# Plan Artifacts

本目录保存需要跨会话保留的 Codex 工作计划。先读 `INDEX.md`，顶层 dated plan 是当前计划面，`archive/<date>/` 中的旧文件只作为过程证据。

每个非平凡实现、排查或架构任务使用一个 Markdown 文件：

- 文件名使用 `YYYY-MM-DD-<short-slug>.md`。
- 优先从 `_template.md` 开始。
- checklist 要随着工作推进更新。
- verification 只记录实际运行过的命令和结果。
- 同一产品区的计划碎片变多时，合并到当前顶层计划，再把旧碎片移到 `archive/<date>/`。

极小 Q&A、单命令检查、纯格式修正，或用户明确说不要计划时，可以跳过计划文件。

## Maintenance

活动中的 Codex 工作需要维护计划：

- 任务开始时先读 `INDEX.md`。
- 任务属于已有范围时，更新当前计划。
- 只有新产品区、新 API 边界、新架构边界或独立调查才新建计划。
- 不要在相关工作完成后留下 `pending`、`in progress` 或未勾选的验证项。

`fix` 请求不需要每次都新建计划。只有修复改变用户可见行为、API/数据契约、布局规则、视觉方向、验证状态，或关闭已有 checklist 项时，才更新相关计划。

## Phase Work

当用户要求“拆分 phase”时，优先在相关当前计划中维护 phase checklist，而不是为每个 phase 新建一个计划文件。

- 每个 phase 要对应可验收的规则、代码、文档或验证结果。
- phase 可以顺序推进，但共享同一个 Context、Scope、Verification 和 Status。
- phase 完成后把 checklist 更新到当前状态，不要留下已经完成但仍未勾选的项。
- 如果 phase 扩展导致计划内容跨多个产品区，再回到 `INDEX.md` 判断是否应该拆出新的当前计划。

## Consolidation

出现以下情况之一，最终回复前先整理计划面：

- 顶层 dated plan 超过 8 个。
- 单次工作创建或更新 3 个以上 plan 文件。
- 多个顶层计划描述同一产品区。
- 计划碎片让当前 source of truth 不清晰。

整理时更新 `INDEX.md`，把当前事实合并进相关顶层计划，并把过期碎片移到 `archive/<YYYY-MM-DD>/`。归档文件是过程证据，不要删除，除非用户明确要求。
