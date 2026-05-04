# Feature-First Module Design

## Purpose

This project should grow by product capability first, not by scattering one feature across route, component, action, IPC, and utility folders without an owning module.

Use this document as the default module boundary rule for non-trivial renderer features. The current starter template is small, so existing files do not need to move immediately. Apply the structure when adding a real product surface or when a route starts accumulating UI, state, request orchestration, and tests.

Feature-first pairs with contract/type-first design. Before implementing a non-trivial feature, define the feature contracts, schemas, state machine, and error shape described in `docs/architecture/type-first-contracts.md`.

## Current Mapping

```text
src/
├── routes/                  # TanStack Router file routes: thin route shell only
├── features/                # Feature-first product modules for growing surfaces
│   └── <feature>/
│       ├── index.ts         # Optional narrow public API; no export *
│       ├── ui/              # Route-local screens, panels, forms, and composition
│       ├── model/           # Feature state, schemas, derived data, reducers
│       ├── api/             # Feature-owned renderer request/action orchestration
│       ├── lib/             # Pure feature-local helpers
│       ├── config/          # Feature-local constants and option lists
│       └── *.test.ts(x)     # Colocated focused tests when useful
├── components/
│   ├── ui/                  # Business-free shadcn primitives
│   └── shared/              # Cross-feature composition after real reuse
├── actions/                 # Renderer adapters for app/window/theme/shell or shared IPC
├── ipc/                     # Main-process contracts, handlers, schemas, and routers
├── layouts/                 # App-level layout shells
├── localization/            # Shared i18n resources
├── utils/                   # Cross-feature utilities only
└── types/                   # Cross-feature shared types only
```

The route tree remains the user-facing URL map:

```text
src/routes/
├── __root.tsx               # Root layout route
├── index.tsx                # /
└── second.tsx               # /second
```

For a new substantial route, keep the route file small:

```tsx
import { createFileRoute } from "@tanstack/react-router";
import { MailboxPage } from "@/features/mailbox";

export const Route = createFileRoute("/mailbox")({
  component: MailboxPage,
});
```

## Dependency Direction

Use this direction for renderer code:

```text
routes -> features -> components/shared or actions -> components/ui or utils/types
```

Rules:

- `src/routes/*` may import feature public APIs, layouts, and route-safe shared helpers. Route files should not own large UI trees, IPC orchestration, or feature state machines.
- `src/features/<feature>/*` owns that feature's UI composition, state, validation, request orchestration, and feature tests.
- A feature must not import another feature directly. If two features need the same behavior, move the shared part down to `components/shared`, `utils`, `types`, or a shared action adapter.
- `components/ui` stays business-free. It accepts props and emits events; it does not call IPC, router APIs, or feature state.
- `components/shared` is for cross-feature composition only after reuse is real. Do not promote code there because it might be reused later.
- `utils` and `types` are cross-feature layers. Feature-only helpers and types stay inside the feature.

## IPC and Actions

Electron capabilities have two sides and should not be hidden inside React components.

- Main-process contracts, schemas, and handlers live under `src/ipc/<capability>/`.
- Renderer-facing wrappers live in `src/actions/` when they are app-wide capabilities such as theme, window, app, or shell.
- Feature-specific request orchestration can live in `src/features/<feature>/api/`, but it should call explicit actions or typed clients instead of reaching into IPC internals.
- When adding a new IPC capability, keep schema, handler, route registration, renderer action, and feature usage traceable as one chain.

## Public API

Feature modules may expose a narrow public API, usually from `src/features/<feature>/index.ts`.

Allowed:

```ts
export { MailboxPage } from "./ui/mailbox-page";
export type { MailboxFilter } from "./model/types";
```

Avoid:

```ts
export * from "./ui";
export * from "./model";
```

Inside a feature, relative imports are fine. Outside a feature, import only the feature's intentional public entrypoints or stable shared modules.

## State and Mutation Rules

Feature state and mutations belong in the owning feature, not in route files or UI primitives.

- Keep local UI state in the smallest relevant component.
- Keep cross-component feature state in `features/<feature>/model`.
- Keep async orchestration in `features/<feature>/api` or a focused model hook.
- Define feature contracts and runtime schemas before wiring UI or IPC calls.
- If TanStack Query is used for a feature, keep query keys explicit and feature-owned.
- Optimistic UI is allowed only as an explicit reversible projection with snapshot, visible pending state, rollback on error, and reconciliation from the real response. Do not invent fake success states.

For this mailbox app, optimistic UI is valid only when the owning feature can name the exact entity and restore the previous state without inventing data. Good candidates are narrow message operations such as read/unread, star/unstar, archive/unarchive, local selection, or draft editor affordances where the draft id already exists.

Do not use optimistic UI for source-of-truth creation or protocol outcomes:

- account registration, credential validation, or encrypted credential persistence;
- IMAP folder sync, message fetch, parsed body/attachment writes, and local cache commits;
- SMTP send completion, outbox retry completion, or sent-mail append;
- host settings, window state, file-system side effects, notifications, deep links, or any IPC result where the main process owns the truth.

The implementation sequence for allowed optimistic updates is:

1. Snapshot every affected surface in the owning feature state.
2. Apply one targeted temporary patch and show a visible pending marker.
3. Block or reconcile overlapping refreshes for the same entity.
4. On success, replace the projection with the main-process or protocol-backed response.
5. On error, restore the snapshot and surface the real error.
6. Refresh the authoritative data source when one exists.

Multi-surface patches must be centralized in the owning feature model or api module and covered by focused tests when the same mailbox state appears in the sidebar, message list, detail pane, composer, search results, or settings surfaces.

## Large React File Splitting

Large React files should be split before they become the long-term owner of unrelated concerns. Prefer feature ownership first, then compound component composition inside the feature.

- Move substantial product surfaces into `src/features/<feature>` instead of letting route files or shared component folders accumulate page logic.
- Keep the exported page or screen component as the composition root. It should read as the mailbox workflow structure, not as a full implementation dump.
- Split feature UI into semantic compound components such as `Header`, `Toolbar`, `List`, `Row`, `Panel`, `Composer`, and `Dialog` when they represent stable parts of the workflow.
- Keep feature-local compound components under `src/features/<feature>/ui/` until there is proven cross-feature reuse.
- Extract state, derived data, schemas, and request orchestration into `model/` or `api/` when JSX, event handlers, and data flow start competing in the same file.
- Do not split by arbitrary line count alone. Split when a file owns multiple responsibilities, hides workflow structure, or makes review and testing harder.

## Migration Rules

- Do not rewrite the starter template into a full feature structure just for purity.
- Start new product surfaces in `src/features/<feature>` once a route has meaningful UI/state/action logic.
- Move existing route code into a feature only when the current task touches that route and the move reduces real complexity.
- When introducing `components/shared`, `utils`, or `types` entries, confirm there is real cross-feature reuse.
- Update this document and the relevant `docs/plan` file when a new feature module changes the architecture boundary.
