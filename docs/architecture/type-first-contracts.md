# Type-First Contracts

## Purpose

Use contract/type-first design for new features, IPC capabilities, persisted data, and cross-boundary state. The goal is to make the system shape explicit before implementation, not to create abstract type machinery.

For this project, "type-first" means:

- define the contract before writing UI or handlers,
- use runtime schemas at untrusted boundaries,
- derive TypeScript types from those schemas where possible,
- model UI and async states as explicit unions,
- keep contracts close to the owning feature or IPC capability.

## Where It Applies

```text
src/features/<feature>/
├── model/
│   ├── schema.ts            # zod/runtime schema for feature-owned data when needed
│   ├── types.ts             # inferred or feature-local types
│   └── state.ts             # discriminated unions, reducers, derived state
├── api/
│   └── *.ts                 # request/action orchestration typed from contracts
└── ui/
    └── *.tsx                # renders typed state and events, does not invent data shape

src/ipc/<capability>/
├── schemas.ts               # runtime input/output/error schemas
├── handlers.ts              # implementation of the schema-backed contract
└── index.ts                 # route registration/public capability surface

src/main/host/
├── settings-store.ts        # host-owned persisted settings parsed through IPC schemas
├── window-state.ts          # schema-backed BrowserWindow restore state
└── *.ts                     # Electron adapters hidden behind IPC/actions
```

## Contract Order

For non-trivial work, define these before implementation:

1. Domain nouns and stable ids.
2. Boundary input/output schemas.
3. Error shape and failure states.
4. UI state machine.
5. Public feature/API entrypoints.
6. Implementation and tests.

This order is especially important for IPC, localStorage, file/system calls, and any data crossing main/renderer boundaries. TypeScript alone cannot verify those runtime inputs.

## Source Of Truth

Every cross-boundary feature must name the source of truth before UI state is wired.

- IMAP is authoritative for received messages, folders, flags, sync cursors, and remote mailbox state.
- SMTP is authoritative for send attempts only after the server accepts the message; local outbox state is a pending projection until then.
- The Electron main process is authoritative for encrypted credentials, host settings, window state, file-system effects, notifications, power state, proxy, and other OS-facing capabilities.
- SQLite/local cache is authoritative only for data that has already been committed by the owning main-process or protocol flow. Renderer state is a view over that data, not a substitute for it.
- React state may hold transient input, selection, pending markers, and reversible projections, but it must not mint canonical ids, fake protocol success, or silently replace failed host/protocol work.

When a feature needs optimistic UI, model it as a projection over the source of truth: stable id, snapshot, pending state, rollback path, real error display, and reconciliation from the authoritative response. If any of those pieces are missing, render loading/error/pending state instead.

## Runtime Schemas

Use `zod` or the project's existing schema tools at boundaries:

- IPC inputs and outputs.
- Electron host settings and window state stored under `app.getPath("userData")`.
- localStorage or persisted settings.
- file contents.
- shell/system command results.
- external API responses.

Prefer deriving TypeScript types from schemas:

```ts
export const mailboxItemSchema = z.object({
  id: z.string(),
  subject: z.string(),
  read: z.boolean(),
});

export type MailboxItem = z.infer<typeof mailboxItemSchema>;
```

Avoid maintaining a separate interface and schema for the same payload unless there is a clear reason.

## State Machines

Async UI state should be a discriminated union instead of several loose booleans:

```ts
type LoadState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: T }
  | { status: "error"; error: string };
```

The UI should render from this state directly. Do not add fake success states or silent fallbacks just to keep a page moving.

## Feature Ownership

- Feature contracts live in `src/features/<feature>/model` when they are feature-specific.
- IPC contracts live in `src/ipc/<capability>/schemas.ts` when they cross the main/renderer boundary.
- Electron host settings use the same IPC schemas in both the `src/main/host/settings-store.ts` implementation and the renderer-facing actions. Missing files may use documented defaults; malformed persisted data should throw rather than silently degrade.
- Shared types move to `src/types` only after real cross-feature reuse exists.
- Shared utilities move to `src/utils` only when they are business-neutral and reused.

## What To Avoid

- Do not create large generic frameworks before the feature needs them.
- Do not introduce abstract base classes or all-purpose `Result` wrappers by default.
- Do not duplicate schema and type definitions that can be inferred.
- Do not use type assertions to paper over unvalidated runtime data.
- Do not let UI components define backend or IPC payload shapes inline.
- Do not let renderer code import Electron or write host settings files directly; use `src/actions/*` wrappers over typed IPC.

Type-first should reduce implementation ambiguity. If a type layer makes the first real feature harder to build or debug, it is probably too abstract.
