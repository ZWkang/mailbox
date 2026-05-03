import fs from "node:fs/promises";
import os from "node:os";
import type {
  RuntimeLogEntry,
  RuntimeLogExportPayload,
  RuntimeLogLevel,
} from "./schemas";

export const RUNTIME_LOG_CAPACITY = 200;

const GLOBAL_KEY = "__mailbox_runtime_log__";

interface RuntimeLogState {
  buffer: RuntimeLogEntry[];
  installed: boolean;
  nextId: number;
  originalError: typeof console.error;
  originalWarn: typeof console.warn;
}

interface RuntimeEventInput {
  level?: RuntimeLogLevel;
  message: string;
  source?: string;
}

function getState(): RuntimeLogState {
  const globalRecord = globalThis as unknown as Record<
    string,
    RuntimeLogState | undefined
  >;
  let state = globalRecord[GLOBAL_KEY];

  if (!state) {
    state = {
      buffer: [],
      installed: false,
      nextId: 1,
      originalError: console.error,
      originalWarn: console.warn,
    };
    globalRecord[GLOBAL_KEY] = state;
  }

  return state;
}

function pushEntry(entry: Omit<RuntimeLogEntry, "id" | "timestamp">): void {
  const state = getState();

  state.buffer.push({
    ...entry,
    id: `runtime-log-${state.nextId}`,
    timestamp: new Date().toISOString(),
  });
  state.nextId += 1;

  if (state.buffer.length > RUNTIME_LOG_CAPACITY) {
    state.buffer.splice(0, state.buffer.length - RUNTIME_LOG_CAPACITY);
  }
}

function stringifyConsoleArg(arg: unknown): string {
  if (arg instanceof Error) {
    return arg.stack || `${arg.name}: ${arg.message}`;
  }

  if (typeof arg === "string") {
    return arg;
  }

  try {
    return JSON.stringify(arg);
  } catch {
    return String(arg);
  }
}

function stringifyConsoleArgs(args: unknown[]): string {
  return args.map(stringifyConsoleArg).join(" ");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function scrubRuntimeLogMessage(
  message: string,
  homeDirectory = os.homedir()
): string {
  let scrubbed = message
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]{12,}/gi, "$1***")
    .replace(/\b(sk-[A-Za-z0-9_-]{8})[A-Za-z0-9_-]+/g, "$1***")
    .replace(/\b(anthropic-[A-Za-z0-9_-]{4})[A-Za-z0-9_-]+/g, "$1***")
    .replace(/\b(key-[A-Za-z0-9_-]{4})[A-Za-z0-9_-]+/g, "$1***")
    .replace(
      /\b(api[_-]?key|token|secret|password)(\s*[:=]\s*["']?)([^"',\s}]+)/gi,
      "$1$2***"
    );

  if (homeDirectory) {
    scrubbed = scrubbed.replace(
      new RegExp(escapeRegExp(homeDirectory), "g"),
      "~"
    );
  }

  return scrubbed;
}

export function recordRuntimeEvent({
  level = "info",
  message,
  source = "runtime",
}: RuntimeEventInput): void {
  pushEntry({
    level,
    message: scrubRuntimeLogMessage(message),
    source,
  });
}

export function installRuntimeLogCapture(): void {
  const state = getState();

  if (state.installed) {
    return;
  }

  console.error = (...args: unknown[]) => {
    recordRuntimeEvent({
      level: "error",
      message: stringifyConsoleArgs(args),
      source: "console",
    });
    state.originalError.apply(console, args);
  };

  console.warn = (...args: unknown[]) => {
    recordRuntimeEvent({
      level: "warn",
      message: stringifyConsoleArgs(args),
      source: "console",
    });
    state.originalWarn.apply(console, args);
  };

  state.installed = true;
}

export function getRuntimeLogEntries(): RuntimeLogEntry[] {
  return [...getState().buffer];
}

export function clearRuntimeLogEntries(): number {
  const state = getState();
  const clearedCount = state.buffer.length;
  state.buffer.length = 0;

  return clearedCount;
}

export function createRuntimeLogExportPayload(): RuntimeLogExportPayload {
  const logs = getRuntimeLogEntries();

  return {
    exportedAt: new Date().toISOString(),
    count: logs.length,
    logs,
  };
}

export async function writeRuntimeLogExportFile(
  filePath: string
): Promise<{ count: number; filePath: string }> {
  const payload = createRuntimeLogExportPayload();
  await fs.writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");

  return {
    count: payload.count,
    filePath,
  };
}
